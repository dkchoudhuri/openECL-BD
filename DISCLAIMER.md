# Disclaimer

Please read this before using openECL-BD for anything other than evaluation.

## No warranty

openECL-BD is provided **"as is", without warranty of any kind**, under the
[GNU AGPL-3.0](LICENSE) (sections 15 and 16). The authors and contributors are not liable
for any loss, misstatement, regulatory finding or other damage arising from its use.

## Not professional advice

Nothing in this repository is accounting, audit, actuarial, legal, tax or regulatory
advice. Implementing IFRS 9 is the responsibility of each reporting entity and its
management, auditors and regulator. Consult qualified professionals before relying on
any output.

## Models are illustrative

The statistical models shipped here (logistic PD scorecard, Vasicek/ASRF conditioning,
macro satellite, two-stage LGD, fractional CCF, lifetime term structure) are **fitted to
synthetic data to demonstrate the method**. Their coefficients mean nothing for a real
portfolio. Before any production use, a bank must:

- recalibrate every model on its own historical data (typically five or more years);
- have the models **independently validated**, as Bangladesh Bank expects;
- document methodology, overlays and governance to its auditors' satisfaction;
- reconcile results to its general ledger and regulatory returns.

## Synthetic data only

All shipped data — the seed workbook in `data/` and the embedded app sample — is
synthetic and flagged `is_synthetic = true`. It describes no real institution or borrower.
Results computed on it must never be submitted to a regulator or used in financial
statements. The app shows a persistent "SYNTHETIC · NOT FOR REGULATORY SUBMISSION" banner
for this reason; do not remove it while synthetic data is loaded.

## Regulations change

The Bangladesh country profile reflects the author's reading of Bangladesh Bank guidance
(including BRPD circulars on loan classification, provisioning and IFRS 9 transition) at
the time of writing. Regulations are amended; verify every threshold, rate and schedule
against the current circulars. All of them are configuration in `country_profiles`, not
code, so they can be corrected without a release.

## No affiliation

openECL-BD is an independent project. It is **not affiliated with, sponsored by or
endorsed by** Bangladesh Bank, the IFRS Foundation or the International Accounting
Standards Board. "IFRS" is a trademark of the IFRS Foundation, used here only to
describe the standard the software implements. The IFRS 9 standard itself is not
included; obtain it from the IFRS Foundation.

## Your data and security

If you load real data, you are responsible for hosting, access control, encryption,
backups, data-protection compliance and any data-localisation requirements that apply to
your institution. Change every demo password and never deploy the demo accounts to an
environment holding real data.
