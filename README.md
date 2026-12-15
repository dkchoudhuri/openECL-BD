# openECL-BD

**Open-source IFRS 9 Expected Credit Loss engine and portal, with a Bangladesh country profile.**

openECL-BD calculates IFRS 9 impairment end to end — staging, 12-month and lifetime ECL,
probability-weighted macro scenarios — and runs it side by side with Bangladesh Bank's
BRPD-15 provisioning regime, including the higher-of rule, Loan Loss Reserve shortfall and
the CET1 transitional add-back. Banks can run it on their own infrastructure, so portfolio
data never leaves the bank.

[![CI](https://github.com/dkchoudhuri/openECL-BD/actions/workflows/ci.yml/badge.svg)](https://github.com/dkchoudhuri/openECL-BD/actions/workflows/ci.yml)
[![License: AGPL v3](https://img.shields.io/badge/License-AGPL_v3-blue.svg)](LICENSE)

> **Synthetic data, illustrative models, no warranty.** Everything shipped here runs on
> synthetic data, and the models are fitted to that data only to demonstrate the method.
> This is not accounting or regulatory advice, and it is not affiliated with or endorsed
> by Bangladesh Bank or the IFRS Foundation. Read [DISCLAIMER.md](DISCLAIMER.md) before
> any real use.

## Features

**Measurement**

- Automatic Stage 1/2/3 classification (30-day SICR and 90-day default backstops, all configurable) with documented manual overrides
- 12-month and lifetime ECL from PD · LGD · EAD, weighted across three or more macro scenarios and discounted
- Statistical models, enabled through configuration: logistic PD scorecard, Vasicek (ASRF) scenario conditioning, macro satellite model, lifetime PD term structure, two-stage LGD and fitted CCF for undrawn exposure
- A per-facility "show full calculation" walkthrough that reproduces the booked ECL exactly, and exports it
- Instant what-if: change scenario weights or assumptions and recompute the whole book in the browser

**Bangladesh regime**

- BRPD-15 classification and provisioning run in parallel with IFRS 9, the higher-of rule, and the Loan Loss Reserve shortfall
- CET1 transitional add-back on the 95/85/70/50/25/0% phase-in schedule

**Governance and reporting**

- Official, versioned calculation runs with immutable per-facility snapshots, reproducible later
- Management overlays with materiality-based, maker-checker approval
- Model inventory and independent validation, with segregation of duties enforced in the database
- IFRS 7 disclosures, regulatory submission calendar and an immutable audit trail
- Seven roles (analyst, finance, model owner, validator, compliance, auditor, admin) enforced by PostgreSQL row-level security, not just the UI

**Built to adapt**

- The engine is jurisdiction-agnostic: every threshold, rate, band and schedule lives in a versioned country profile, so a new regime is configuration, not code

## How it works

```
packages/core-engine/   Pure TypeScript IFRS 9 engine — no database or UI dependencies
web/                    React + Vite + Tailwind portal
supabase/migrations/    PostgreSQL schema, grants and row-level-security policies
supabase/functions/     calc-run Edge Function for official runs (reuses the same engine)
scripts/                Migration runner, seed loader, model fitting, QA suite
data/                   Synthetic seed workbook (300 facilities, 150 borrowers)
```

The same engine runs in the browser (what-if) and on the server (official runs), so both
always agree. Bangladesh's rules are data in the `country_profiles` table, read at runtime.

## Quick start

You need **Node.js 22+**. For a backend, use **Docker** (local Supabase) or a free hosted
Supabase project.

### 1. Try it without a backend (2 minutes)

```bash
npm install
npm run dev
```

Open http://localhost:5173. With no backend configured, the app runs in **Demo mode** on an
embedded synthetic sample.

### 2. Run the full stack locally (about 15 minutes; first run downloads Docker images)

```bash
npm install
npm run build:engine
npx supabase start          # local Postgres + Auth + API in Docker; applies the migrations
```

Get the local connection details, then put them in two env files:

```bash
npx supabase status -o env      # prints DB_URL, API_URL and ANON_KEY
cp .env.example .env            # DATABASE_URL = DB_URL; choose a DEMO_USER_PASSWORD
cp web/.env.example web/.env    # VITE_SUPABASE_URL = API_URL; VITE_SUPABASE_ANON_KEY = ANON_KEY
```

If another local Supabase project already uses the default ports, stop it first
(`npx supabase stop --project-id <name>`) or change the ports in `supabase/config.toml`.

Then load the synthetic data and fit the models:

```bash
npm run db:setup        # confirms migrations (already applied by supabase start)
npm run db:seed         # load the synthetic workbook
npm run db:users        # 7 demo role accounts (password = DEMO_USER_PASSWORD)
npm run db:gov          # model inventory, validations, submission calendar
npm run db:fit-pd       # fit the PD + macro models → active "Model-driven" profile
npm run db:fit-lgd-ead  # fit the LGD + CCF models
npm run dev
```

Sign in at http://localhost:5173 as, for example, `finance@ecl.demo` with your
`DEMO_USER_PASSWORD`. Optionally verify the install:

```bash
node scripts/qa-suite.mjs   # functional + security checks against your backend
```

### 3. Hosted Supabase

Create a project, then use its connection string (Project Settings → Database) as
`DATABASE_URL` and its URL and anon key in `web/.env`. Run the same `db:*` steps from step 2.
For official runs, deploy the Edge Function:

```bash
npm run edge:prepare
npx supabase functions deploy calc-run --project-ref <your-project-ref>
```

The web app is a static site (`npm run build` → `web/dist`) and can be hosted anywhere;
`web/public/_headers` and `_redirects` configure security headers and SPA routing on
Netlify.

## Configuration

| Where | What |
|---|---|
| `country_profiles` table (edit in the app under **Country configuration**) | Staging backstops, scenarios and weights, PD/LGD/CCF models, BRPD-15 bands, CET1 schedule |
| `.env` | `DATABASE_URL`, `SEED_XLSX`, `DEMO_USER_PASSWORD` (scripts only) |
| `web/.env` | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SOURCE_URL`, `VITE_DEMO_PASSWORD` |

Before using real data, see the deployment notes in [SECURITY.md](SECURITY.md): never seed
the demo accounts into a real environment, and leave `VITE_DEMO_PASSWORD` empty.

## Editions

openECL-BD is **open-core**. This repository — the engine, models, Bangladesh profile and
the full portal — is free under the AGPL-3.0. A commercial licence (for institutions that
can't use AGPL software), commercial add-ons (core-banking integration, automated
Bangladesh Bank filings, workflow, stress testing, multi-country) and implementation,
calibration and validation services are available. See [COMMERCIAL.md](COMMERCIAL.md).

## Contributing

Contributions are welcome, including corrections when Bangladesh Bank amends a circular.
Read [CONTRIBUTING.md](CONTRIBUTING.md); you'll be asked to sign the [CLA](CLA.md) on your
first pull request. Please follow the [Code of Conduct](CODE_OF_CONDUCT.md), and report
vulnerabilities privately as described in [SECURITY.md](SECURITY.md).

## Contact

Questions, a demo, commercial licensing, implementation or support: **Daipayan Kar Choudhuri**,
[dkchoudhuri@outlook.com](mailto:dkchoudhuri@outlook.com). For bugs and feature requests, please
[open an issue](https://github.com/dkchoudhuri/openECL-BD/issues); report security problems as
described in [SECURITY.md](SECURITY.md), not in a public issue.

## Licence

Copyright © 2026 Daipayan Kar Choudhuri.

Licensed under the [GNU Affero General Public License v3.0 only](LICENSE). If you modify
openECL-BD and let others use it over a network, you must offer them the source of your
modified version (the app links to its source via `VITE_SOURCE_URL`). Third-party
components are listed in [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md); see also
[NOTICE](NOTICE).

"IFRS" is a trademark of the IFRS Foundation, used here only to describe the standard this
software implements. The IFRS 9 standard is not included; obtain it from
[ifrs.org](https://www.ifrs.org/).
