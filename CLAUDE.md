# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

**openECL-BD** — an open-source (AGPL-3.0-only, open-core) IFRS 9 Expected Credit Loss engine
and web portal, shipped with a Bangladesh country profile. See `README.md` for the overview,
`COMMERCIAL.md` for the open-core split and `CONTRIBUTING.md` for contribution rules.

All shipped data is **synthetic** (`is_synthetic = true`) and must never be presented as
regulator-ready. The persistent "SYNTHETIC · NOT FOR REGULATORY SUBMISSION" banner and per-export
marking are intentional — do not remove them. Never add real bank, borrower or personal data.

## Commands

Run all `npm` commands from the repo root (npm workspaces).

```bash
npm install              # install all workspaces
npm run build:engine     # build only the engine (web and scripts import its compiled dist)
npm test                 # core-engine unit tests (node --test)
npm run dev              # web app at http://localhost:5173 (Vite)
npm run build            # build core-engine then web
npm run typecheck        # tsc --noEmit across workspaces

# single engine test file / filter:
node --import tsx --test packages/core-engine/src/engine.test.ts
node --import tsx --test-name-pattern "higher-of" packages/core-engine/src/*.test.ts
```

Always run `npm run typecheck` before considering web work done — `vite build` uses esbuild and
does **not** fail on type errors or unused imports, but `tsc` (and CI) will.

Database (needs `DATABASE_URL` in the root `.env`):

```bash
npm run db:setup       # apply supabase/migrations/*.sql once each (tracked in public._migrations;
                       # also skips files the Supabase CLI already applied)
npm run db:seed        # load the synthetic workbook (data/) — truncates + reloads inputs
npm run db:users       # 7 demo role accounts; password = DEMO_USER_PASSWORD or a printed random one
npm run db:gov         # governance seed (model versions, validations, submission calendar)
npm run db:fit-pd      # fit logistic PD + macro satellite → sole active 'Model-driven' profile
npm run db:fit-lgd-ead # fit two-stage LGD + fractional CCF into the active profile, recompute
npm run db:recompute   # re-express seeded ecl_results/reserve_calc with the active profile
```

Full seed pipeline order: `db:setup` → `db:seed` → `db:users` → `db:gov` → `db:fit-pd` → `db:fit-lgd-ead`.
`ecl_results`/`reserve_calc`/`brpd15_legacy` are engine-generated from `stage_history`, not stored in the workbook.

Local backend: `npx supabase start` (Docker) applies `supabase/migrations` itself; `db:setup` then
recognises them as applied.

Edge Function & integration tests:

```bash
npm run edge:prepare                     # vendor the compiled engine into supabase/functions/calc-run/_engine (gitignored)
npx supabase functions deploy calc-run   # needs an Owner/Admin/Developer role on the project
node scripts/qa-suite.mjs                # functional + security suite vs a backend (anon key + RLS); needs DEMO_USER_PASSWORD
```

## Architecture

The design is a **jurisdiction-agnostic core engine + a country configuration profile**.
Bangladesh's rules are never hard-coded in the engine — they live in the `country_profiles` table
as a JSON `CountryProfile` and are read at runtime.

```
packages/core-engine/   Pure-TS IFRS 9 engine. No DB/UI deps. The single source of calculation truth.
web/                    React + Vite + TS + Tailwind SPA.
supabase/migrations/    Ordered SQL (schema, RLS, grants), 0001–0006.
supabase/functions/     Deno Edge Function `calc-run` for official versioned runs (vendors the engine).
scripts/                Node/tsx tools: migration runner, xlsx loader, seeders, model fitting, recompute, edge prep, QA suite.
data/                   Synthetic seed workbook.
```

### Core engine (`packages/core-engine/src`)
Pure functions consuming a `CountryProfile` (`types.ts`, seeded by `profiles/bangladesh.ts`):
`staging.ts` (Stage 1/2/3 from DPD backstops) → `ecl.ts` (PD·LGD·EAD, scenario weighting)
→ `dualRun.ts` (BRPD-15 classification, higher-of, LLR shortfall) → `cet1.ts` (add-back schedule).
`run.ts` composes these into `runFacility()` + `summarizePortfolio()`. The same code runs **both**
client-side (instant what-if) and server-side in `calc-run` — keep it dependency-free and
deterministic. `engine.test.ts` + `models.test.ts` pin the numbers; update them when changing math.

**Model layer is opt-in via the profile, not the code.** When the active profile carries the relevant
fields, `computeEcl` swaps flat proxies for statistical models — `pdModel` (logistic scorecard,
`logistic.ts`), `assetCorrelation` + scenario `z` (Vasicek ASRF conditioning, `vasicek.ts` on
`stats.ts` Φ/Φ⁻¹), `lifetimeTermStructure` (discounted Stage-2 term structure), `lgdModel` (two-stage
LGD, `lgd.ts`), `ccfModel` (fitted CCF, `ccf.ts`) or flat `ccf`. Absent those fields it falls back
to flat proxies. The sole active BD profile is `Model-driven`, written by `db:fit-pd` from the `base`
scaffold in `bangladesh.ts`. `explain.ts` (`explainEcl`) reproduces `computeEcl` exactly — a
unit-tested invariant powering the "Show full calc" walkthrough.

### Official runs (`supabase/functions/calc-run`)
Finance/admin trigger a versioned run that reuses the engine via a vendored compiled copy under
`_engine/`, writing a `calc_runs` header + immutable per-facility `ecl_results`/`reserve_calc`
snapshots tagged with the run id and profile version. **After any engine change, re-run
`npm run edge:prepare` and redeploy.** The DB→engine category normalization is duplicated here —
keep it in sync with `web/src/data/live.ts`.

### Web data flow
`web/src/data/usePortfolio.ts` loads raw `FacilitySnapshot[]` + the active `CountryProfile` (live via
`data/live.ts`, or the embedded synthetic `data/sample.ts` fallback) and runs the engine in a
`useMemo`, exposing `{ snapshots, profile, results, summary, loading, source, error }`. What-if
screens (`EclWorkbench`, `Config`) re-run the engine on an **edited copy** of the profile — never
mutate the source. A failed live query falls back to the sample with `source: 'sample'`.

`data/live.ts` scopes the active profile to `country_code = 'BD'` with `.maybeSingle()` and
**normalizes** DB category strings to engine enums (DB `'Agri / Micro'` → engine `'Agri/Micro'`).

### Auth & access control
`web/src/lib/auth.tsx` wraps the app; `App.tsx` gates routes. Seven roles drive nav filtering
(`AppShell.tsx`) and **database RLS**, which is the real enforcement — e.g. a model owner can insert
`model_versions` but not `validations` (Postgres `42501`), and vice-versa (segregation of duties).
When adding a table, add both a grant and an RLS policy, and gate the UI for symmetry.

### Project identity & licence
`web/src/lib/project.ts` holds the name, version and `SOURCE_URL` (AGPL §13 source offer, shown on
the login screen and sidebar; override with `VITE_SOURCE_URL` for forks). Every source file starts
with an SPDX header (`AGPL-3.0-only`) — CI enforces it.

## Gotchas

- **`DATABASE_URL` with a `#` in the password must be double-quoted in `.env`** (dotenv treats `#`
  as a comment). `scripts/db.ts` parses the URI manually and enables SSL — reuse it.
- **Raw-SQL tables don't auto-grant to `anon`/`authenticated`.** Add explicit `GRANT`s or PostgREST
  returns "permission denied" even with RLS policies. Read policies target `to authenticated`
  directly (see `0002`/`0003`).
- **Seeding auth.users via SQL** needs the token columns (`confirmation_token`, `recovery_token`,
  `email_change*`, `phone_change*`, `reauthentication_token`) set to `''` not NULL, or GoTrue login
  500s. See `scripts/seed-users.ts`.
- **Migrations are not idempotent**; add new schema as a new numbered file.
- **Edit the seed workbook only with Python/openpyxl** — rewriting it with SheetJS corrupts it.

## Conventions

- Jurisdiction-specific values live in `CountryProfile`/`country_profiles`, never in engine code.
- Money is BDT; format via `web/src/lib/format.ts` (`bdt`/`bdtFull` use crore/lakh, `tnum` for tables).
- Palette: slate neutrals + a single deep-teal `brand` accent; stage colors `stage1/2/3`. Charts use Recharts.
