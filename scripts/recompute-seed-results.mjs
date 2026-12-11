// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

/**
 * Recomputes the seeded (run_id IS NULL) ecl_results + reserve_calc time series
 * with the active model-driven country profile, so the stored figures reflect the
 * model (logistic PD, Vasicek FLI, lifetime term structure) rather than the old
 * flat-proxy seed values. Keeps each period's EAD/stage; replaces PD/LGD/multiplier/ECL.
 *
 * Used by fit-pd-model.mjs and runnable standalone:  npm run db:recompute
 */
import 'dotenv/config';
import { createDbClient } from './db.js';
import { computeEcl, classifyLegacy, computeReserve } from '@ecl/core-engine';

const SEG = { 'Agri / Micro': 'Agri/Micro', 'Agri/Micro': 'Agri/Micro', Retail: 'Retail', SME: 'SME', Corporate: 'Corporate' };
const COLL = ['Land / Building', 'Cash / FDR', 'Plant & Machinery', 'Inventory / Stock', 'Unsecured'];
const DPD_BY_STAGE = { 1: 0, 2: 45, 3: 120 };

/** Recompute in place using an already-connected pg client and the model profile object. */
export async function recomputeSeedResults(client, prof) {
  const rateRows = (await client.query('select facility_id, interest_rate_pct from facilities')).rows;
  const rate = Object.fromEntries(rateRows.map((r) => [r.facility_id, r.interest_rate_pct != null ? Number(r.interest_rate_pct) : undefined]));
  const rows = (await client.query('select id, facility_id, period_date, stage, segment, collateral_type, ead_bdt from ecl_results where run_id is null')).rows;

  let n = 0;
  for (const r of rows) {
    const stage = Number(r.stage);
    const snap = {
      facilityId: r.facility_id,
      segment: SEG[r.segment] || 'Retail',
      collateralType: COLL.includes(r.collateral_type) ? r.collateral_type : 'Unsecured',
      ead: Number(r.ead_bdt),            // keep the period's exposure as EAD (no CCF re-gross)
      dpd: DPD_BY_STAGE[stage] ?? 0,
      interestRatePct: rate[r.facility_id],
    };
    const e = computeEcl(snap, stage, prof);
    await client.query(
      `update ecl_results set pd_applicable=$1, lgd=$2, ead_bdt=$3, ecl_base_bdt=$4, weighted_multiplier=$5, scenario_weighted_ecl_bdt=$6 where id=$7`,
      [e.pd, e.lgd, e.ead, e.eclBase, e.weightedMultiplier ?? (e.eclBase ? e.scenarioWeightedEcl / e.eclBase : 1), e.scenarioWeightedEcl, r.id]);

    const legacy = classifyLegacy(snap.dpd, snap.ead, prof);
    const res = computeReserve(e.scenarioWeightedEcl, legacy.provisionAmount);
    await client.query(
      `update reserve_calc set ecl_amount_bdt=$1, legacy_provision_bdt=$2, higher_of_bdt=$3, llr_shortfall_bdt=$4
       where run_id is null and facility_id=$5 and period_date=$6`,
      [res.eclAmount, res.legacyProvision, res.higherOf, res.llrShortfall, r.facility_id, r.period_date]);
    n++;
  }
  return n;
}

// ---- CLI: connect, load the active profile, recompute ----
async function main() {
  const client = createDbClient();
  await client.connect();
  try {
    const prof = (await client.query("select parameters from country_profiles where country_code='BD' and is_active=true limit 1")).rows[0]?.parameters;
    if (!prof) throw new Error('No active BD profile');
    const p = typeof prof === 'string' ? JSON.parse(prof) : prof;
    await client.query('begin');
    const n = await recomputeSeedResults(client, p);
    await client.query('commit');
    console.log(`✔ Recomputed ${n} ecl_results + reserve_calc rows with profile '${p.profileVersion}'`);
  } catch (e) { await client.query('rollback'); throw e; } finally { await client.end(); }
}

// run only when invoked directly (not when imported by fit-pd-model.mjs)
if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}`) {
  main().catch((e) => { console.error('✖', e.message); process.exit(1); });
}
