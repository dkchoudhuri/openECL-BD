# Editions and commercial licensing

openECL-BD follows an **open-core** model.

## Community edition (this repository) — GNU AGPL-3.0

Everything in this repository is free software under the [AGPL-3.0](LICENSE):

- the jurisdiction-agnostic IFRS 9 calculation engine (staging/SICR, 12-month and lifetime
  ECL, scenario weighting, discounting);
- the statistical model layer (logistic PD, Vasicek conditioning, macro satellite, two-stage
  LGD, fractional CCF, lifetime term structure) and its fitting scripts;
- the Bangladesh country profile (BRPD-15 dual-run, higher-of, Loan Loss Reserve, CET1
  transitional add-back);
- the web portal: dashboard, staging and overrides, what-if workbench, calculation
  walkthrough, dual-run, CET1, IFRS 7 disclosures, official runs, overlays with
  maker-checker approval, models and validation, submission calendar, audit trail and
  country configuration;
- role-based access enforced by database row-level security.

You may use, study, modify and share it. If you modify it and let others use it over a
network, AGPL-3.0 section 13 requires you to offer them your modified source.

## Commercial edition and services

Available from the copyright holder:

- **Commercial licence** — use and modify openECL-BD without the AGPL's source-sharing
  obligations, for institutions whose policies don't allow AGPL software.
- **Commercial add-ons** (roadmap) — core-banking data integration, automated regulatory
  filings in Bangladesh Bank formats, approval workflow and notifications, stress testing
  and scenario designer, multi-country operation.
- **Services** — implementation, model calibration on your portfolio history, support for
  independent validation, hosting, and support agreements.

Contributions to this repository are accepted under the [CLA](CLA.md), which allows the
Project to keep offering both licences.

## Contact

Daipayan Kar Choudhuri · dkchoudhuri@outlook.com
