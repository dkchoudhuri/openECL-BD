# Contributing to openECL-BD

Thanks for helping. Bug reports, regulatory updates, tests, documentation and code are all
welcome — especially from people who work with IFRS 9 or Bangladesh Bank provisioning in
practice.

## Before you start

- **Sign the CLA.** All contributions are accepted under the [Contributor License
  Agreement](CLA.md). On your first pull request a bot asks you to comment
  `I have read the CLA Document and I hereby sign the CLA`. The CLA lets the project offer
  both the AGPL edition and a commercial licence ([COMMERCIAL.md](COMMERCIAL.md)); you keep
  the copyright in your work.
- **Follow the [Code of Conduct](CODE_OF_CONDUCT.md).**
- **Security issues** go through [SECURITY.md](SECURITY.md), never a public issue.
- **Never include real data.** No real bank, borrower, account or personal data in code,
  tests, issues or screenshots. The seed data is synthetic; keep it that way.
- For anything larger than a small fix, open an issue first so we can agree the approach.

## Development setup

See the Quick start in the [README](README.md). In short:

```bash
npm install
npm run build:engine
npm test             # engine unit tests
npm run typecheck    # strict tsc across workspaces (vite build does NOT catch type errors)
npm run dev          # web app on http://localhost:5173
```

## Project rules

These keep the engine trustworthy and the project jurisdiction-agnostic:

1. **Jurisdiction rules are configuration, not code.** Thresholds, rates, schedules and
   classification bands belong in the `CountryProfile` (`country_profiles` table,
   `packages/core-engine/src/profiles/`). The engine must not hard-code Bangladesh.
2. **The engine stays pure.** `packages/core-engine` has no database, network or UI
   dependencies and is deterministic — the same code runs in the browser and in the
   `calc-run` Edge Function.
3. **Math changes need tests.** Update `engine.test.ts` / `models.test.ts`, and keep the
   invariant that `explainEcl` reproduces `computeEcl` exactly.
4. **After engine changes**, run `npm run edge:prepare` and note in the PR that the
   `calc-run` function must be redeployed.
5. **Database changes** go in a new numbered file in `supabase/migrations/` (migrations are
   applied once and never edited). Every new table needs an explicit `GRANT` **and** a
   row-level-security policy; RLS is the real access control.
6. **Keep the synthetic-data banner** and per-export marking while synthetic data is loaded.
7. **Licence headers.** Start every new source file with:

   ```ts
   // SPDX-License-Identifier: AGPL-3.0-only
   // Copyright (C) 2026 Daipayan Kar Choudhuri
   ```

   (`--` instead of `//` in SQL.) CI fails without it.

## Pull requests

- Keep each PR focused on one change, with a clear description and how you tested it.
- CI must pass: typecheck, engine tests, build and the licence-header check.
- For calculation changes, explain the expected figures and the reference (IFRS 9
  paragraph or Bangladesh Bank circular).
- Run `node scripts/qa-suite.mjs` against a local stack if you touched RLS, auth or the
  data layer.

## Regulatory updates

Bangladesh Bank amends circulars; please tell us. Open an issue using the "Feature or
regulatory change" template with the circular number and date. Most updates are a
country-profile change rather than an engine change.
