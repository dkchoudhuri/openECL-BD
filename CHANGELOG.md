# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [0.1.0] — 2026-12-16

First public release.

### Added

- Jurisdiction-agnostic IFRS 9 engine (`@ecl/core-engine`): Stage 1/2/3 staging with DPD
  backstops, 12-month and lifetime ECL, probability-weighted scenarios, discounting,
  dual-run against a local provisioning regime, higher-of rule, reserve shortfall and CET1
  transitional add-back.
- Statistical model layer, enabled through the country profile: logistic PD scorecard,
  Vasicek/ASRF scenario conditioning, macro satellite, lifetime term structure, two-stage
  LGD and fractional CCF, with fitting scripts (IRLS and OLS).
- `explainEcl` calculation walkthrough that reproduces each facility's ECL exactly.
- Bangladesh country profile: BRPD-15 classification and provisioning, higher-of, Loan Loss
  Reserve, CET1 phase-in.
- Web portal: dashboard, staging and overrides, what-if workbench, dual-run, CET1, IFRS 7
  disclosures, official calculation runs, overlays with maker-checker approval, models and
  validation, submission calendar, audit trail, country configuration.
- Seven roles enforced by PostgreSQL row-level security; `calc-run` Edge Function for
  versioned, reproducible official runs.
- Synthetic seed dataset (300 facilities, 150 borrowers) and a functional + security QA
  suite.
- `scripts/gen-third-party-licenses.mjs`, which regenerates `THIRD_PARTY_LICENSES.md` from the
  lockfile.

### Requirements

- Node.js 22 or later. Built with TypeScript 7, React 19, Vite 8 and Supabase.

[0.1.0]: https://github.com/dkchoudhuri/openECL-BD/releases/tag/v0.1.0
