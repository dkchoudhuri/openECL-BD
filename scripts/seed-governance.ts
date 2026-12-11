// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

/**
 * Seeds illustrative governance data so the Phase 2 screens are populated:
 * model versions, independent validations, and the regulatory submission
 * calendar (including Bangladesh's 15 Jul 2026 framework-filing deadline).
 * Re-runnable: clears these tables first. Overlays are created via the UI.
 *
 * Usage:  DATABASE_URL=postgres://... npm run db:gov
 */
import 'dotenv/config';
import { createDbClient } from './db.js';

async function main() {
  const client = createDbClient();
  await client.connect();
  console.log('• Connected to database');

  try {
    await client.query('begin');
    await client.query('truncate model_versions, validations, regulatory_submissions restart identity cascade');

    // --- Model versions (PD/LGD/EAD/FLI) ---
    await client.query(`insert into model_versions (model_id, version, model_type, effective_date, calibration_window, approver, approved_at) values
      ('PD-RETAIL', 'v1.2', 'PD', '2026-01-01', '2021-01 to 2025-12 (5y)', 'Model Risk Committee', '2025-12-15'),
      ('PD-SME',    'v1.1', 'PD', '2026-01-01', '2021-01 to 2025-12 (5y)', 'Model Risk Committee', '2025-12-15'),
      ('PD-CORP',   'v1.0', 'PD', '2026-01-01', '2021-01 to 2025-12 (5y)', 'Model Risk Committee', '2025-12-15'),
      ('LGD-SECURED','v1.0','LGD','2026-01-01', '2021-01 to 2025-12 (5y)', 'Model Risk Committee', '2025-12-15'),
      ('EAD-CCF',   'v0.9', 'EAD', '2026-01-01', '2022-01 to 2025-12 (4y)', 'Pending', null),
      ('FLI-MACRO', 'v1.0', 'FLI', '2026-04-01', 'BB/BBS series, 3 scenarios', 'Board Risk Committee', '2026-03-20')`);

    // --- Independent validations (validator segregated from model owner) ---
    await client.query(`insert into validations (model_id, validator, scope, findings, severity, submission_date, remediation_due) values
      ('PD-RETAIL', 'External — Independent Validator (illustrative)', 'Data, design, computation, back-test', 'Stable; minor documentation gap in override log.', 'low', '2026-05-10', '2026-06-10'),
      ('PD-SME', 'External — Independent Validator (illustrative)', 'Data, design, computation, back-test', 'Calibration window adequate; recommend annual re-fit.', 'medium', '2026-05-10', '2026-06-10'),
      ('EAD-CCF', 'Internal — Model Validation Unit', 'Design & data sufficiency', 'Insufficient history (4y vs 5y minimum); remediation required before production.', 'high', null, null)`);

    // --- Regulatory submission calendar (Bangladesh profile) ---
    await client.query(`insert into regulatory_submissions (country_code, period, submission_type, due_date, filed_date, status) values
      ('BD', '2026', 'framework', '2026-07-15', null, 'upcoming'),
      ('BD', 'Q1-2026', 'statement_of_changes', '2026-04-30', '2026-04-28', 'filed'),
      ('BD', 'Q1-2026', 'reconciliation', '2026-04-30', '2026-04-29', 'filed'),
      ('BD', 'Q2-2026', 'statement_of_changes', '2026-07-30', null, 'upcoming'),
      ('BD', 'Q2-2026', 'reconciliation', '2026-07-30', null, 'upcoming'),
      ('BD', '2026', 'ifrs7', '2026-08-31', null, 'upcoming')`);

    await client.query('commit');
    console.log('✔ Governance data seeded (6 models, 3 validations, 6 submissions)');
  } catch (err) {
    await client.query('rollback');
    throw err;
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('✖ Governance seed failed:', err.message);
  process.exit(1);
});
