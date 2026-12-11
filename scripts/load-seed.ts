// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

/**
 * Loads the synthetic seed workbook (data/openECL-BD_Seed_Dataset.xlsx)
 * into the Supabase Postgres database identified by DATABASE_URL.
 *
 * Every row is tagged is_synthetic = true (FR-DEMO-02). The canonical tables are
 * truncated and reloaded, so this is safe to re-run. The country_profiles row is
 * seeded from the engine's BANGLADESH_PROFILE so app config and engine stay in sync.
 *
 * Usage:  DATABASE_URL=postgres://... npm run db:seed
 */
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import type { Client } from 'pg';
import * as XLSX from 'xlsx';
import { createDbClient } from './db.js';
import { BANGLADESH_PROFILE, computeEcl, classifyLegacy, computeReserve } from '../packages/core-engine/src/index.js';
import type { Segment, CollateralType, Stage } from '../packages/core-engine/src/index.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');

// ---- value coercion -------------------------------------------------------
function toISODate(v: unknown): string | null {
  if (v == null || v === '') return null;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'number') {
    const d = XLSX.SSF ? XLSX.SSF.parse_date_code(v) : null;
    if (d) return `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`;
  }
  const s = String(v);
  return s.length >= 10 ? s.slice(0, 10) : s;
}
function toBool(v: unknown): boolean {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0;
  const s = String(v).trim().toLowerCase();
  return s === 'true' || s === '1' || s === 'yes' || s === 'y';
}
function num(v: unknown): number | null {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

// ---- generic batched insert ----------------------------------------------
async function insertRows(
  client: Client,
  table: string,
  columns: string[],
  rows: unknown[][],
  chunkSize = 500,
) {
  if (rows.length === 0) {
    console.log(`  · ${table}: 0 rows`);
    return;
  }
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    const values: unknown[] = [];
    const tuples = chunk.map((row, r) => {
      const ph = row.map((_, c) => `$${r * columns.length + c + 1}`);
      values.push(...row);
      return `(${ph.join(',')})`;
    });
    await client.query(
      `insert into ${table} (${columns.join(',')}) values ${tuples.join(',')}`,
      values,
    );
  }
  console.log(`  · ${table}: ${rows.length} rows`);
}

function sheet(wb: XLSX.WorkBook, name: string): Record<string, unknown>[] {
  const ws = wb.Sheets[name];
  if (!ws) throw new Error(`Sheet "${name}" not found in workbook`);
  return XLSX.utils.sheet_to_json(ws, { defval: null, raw: true });
}

async function main() {
  const xlsxPath = resolve(
    repoRoot,
    process.env.SEED_XLSX ?? 'data/openECL-BD_Seed_Dataset.xlsx',
  );
  console.log('• Reading workbook:', xlsxPath);
  const wb = XLSX.read(readFileSync(xlsxPath), { cellDates: true });

  const client = createDbClient();
  await client.connect();
  console.log('• Connected to database');

  try {
    await client.query('begin');

    // Wipe canonical + output tables for a clean reload.
    await client.query(`truncate
      borrowers, facilities, collateral, macro_scenarios, stage_history,
      brpd15_legacy, ecl_results, reserve_calc, cet1_transition
      restart identity cascade`);

    // --- country profile (from the engine, kept in sync) ---
    await client.query(
      `insert into country_profiles (country_code, country_name, version, parameters, effective_date, approver, is_active)
       values ($1,$2,$3,$4,$5,$6,true)
       on conflict (country_code, version) do update set parameters = excluded.parameters, is_active = true`,
      [
        BANGLADESH_PROFILE.countryCode,
        BANGLADESH_PROFILE.countryName,
        BANGLADESH_PROFILE.profileVersion,
        JSON.stringify(BANGLADESH_PROFILE),
        '2026-06-18',
        'Seed loader',
      ],
    );
    console.log('  · country_profiles: 1 row (Bangladesh)');

    // --- Borrowers ---
    await insertRows(client, 'borrowers',
      ['borrower_id','borrower_name','segment','sector','internal_rating','external_rating','related_party_flag','onboarding_date','is_synthetic'],
      sheet(wb, 'Borrowers').map((r) => [
        r.borrower_id, r.borrower_name, r.segment, r.sector, r.internal_rating,
        r.external_rating, toBool(r.related_party_flag), toISODate(r.onboarding_date), true,
      ]),
    );

    // --- Facilities ---
    await insertRows(client, 'facilities',
      ['facility_id','borrower_id','product_type','currency','origination_date','limit_bdt','outstanding_balance_bdt','interest_rate_pct','dpd_current','segment','collateral_type','in_ts_subset','is_synthetic'],
      sheet(wb, 'Facilities').map((r) => [
        r.facility_id, r.borrower_id, r.product_type, r.currency, toISODate(r.origination_date),
        num(r.limit_bdt), num(r.outstanding_balance_bdt), num(r.interest_rate_pct), num(r.dpd_current),
        r.segment, r.collateral_type, toBool(r.in_ts_subset), true,
      ]),
    );

    // --- Collateral ---
    await insertRows(client, 'collateral',
      ['collateral_id','facility_id','type','valuation_date','valuation_amount_bdt','haircut_pct','adjusted_value_bdt','is_synthetic'],
      sheet(wb, 'Collateral').map((r) => [
        r.collateral_id, r.facility_id, r.type, toISODate(r.valuation_date),
        num(r.valuation_amount_bdt), num(r.haircut_pct), num(r.adjusted_value_bdt), true,
      ]),
    );

    // --- Macro_Scenarios ---
    await insertRows(client, 'macro_scenarios',
      ['scenario','month_index','scenario_date','gdp_growth_pct','inflation_pct','unemployment_pct','fx_rate_bdt_usd','probability_weight','is_synthetic'],
      sheet(wb, 'Macro_Scenarios').map((r) => [
        r.scenario, num(r.month_index), toISODate(r.scenario_date), num(r.gdp_growth_pct),
        num(r.inflation_pct), num(r.unemployment_pct), num(r.fx_rate_bdt_usd), num(r.probability_weight), true,
      ]),
    );

    // --- Stage_History ---
    await insertRows(client, 'stage_history',
      ['facility_id','month_index','period_date','dpd','balance_bdt','stage','sicr_trigger','default_flag','forbearance_flag','is_synthetic'],
      sheet(wb, 'Stage_History').map((r) => [
        r.facility_id, num(r.month_index), toISODate(r.period_date), num(r.dpd), num(r.balance_bdt),
        num(r.stage), r.sicr_trigger, toBool(r.default_flag), toBool(r.forbearance_flag), true,
      ]),
    );

    // --- Engine-generated result tables (no hard-coded results in the workbook) ---
    // ecl_results, reserve_calc and brpd15_legacy are DERIVED by the same engine from
    // the per-period stage_history (real dpd / balance / stage) + facility attributes,
    // so the model is the single source of truth. (db:fit-pd then upgrades ecl_results /
    // reserve_calc from the base scaffold to the fitted model profile.)
    const SEG: Record<string, Segment> = { 'Agri / Micro': 'Agri/Micro', 'Agri/Micro': 'Agri/Micro', Retail: 'Retail', SME: 'SME', Corporate: 'Corporate' };
    const COLLSET: CollateralType[] = ['Land / Building', 'Cash / FDR', 'Plant & Machinery', 'Inventory / Stock', 'Unsecured'];
    const facById = new Map(sheet(wb, 'Facilities').map((r) => [r.facility_id as string, r]));
    const eclRows: unknown[][] = [], reserveRows: unknown[][] = [], brpdRows: unknown[][] = [];
    for (const sh of sheet(wb, 'Stage_History')) {
      const fac = facById.get(sh.facility_id as string);
      if (!fac) continue;
      const stage = (num(sh.stage) ?? 1) as Stage;
      const ead = num(sh.balance_bdt) ?? 0;
      const dpd = num(sh.dpd) ?? 0;
      const snap = {
        facilityId: sh.facility_id as string,
        segment: SEG[fac.segment as string] ?? 'Retail',
        collateralType: (COLLSET as string[]).includes(fac.collateral_type as string) ? (fac.collateral_type as CollateralType) : 'Unsecured',
        ead, dpd,
        interestRatePct: fac.interest_rate_pct != null ? Number(fac.interest_rate_pct) : undefined,
      };
      const e = computeEcl(snap, stage, BANGLADESH_PROFILE);
      const legacy = classifyLegacy(dpd, ead, BANGLADESH_PROFILE);
      const res = computeReserve(e.scenarioWeightedEcl, legacy.provisionAmount);
      const pd = toISODate(sh.period_date);
      eclRows.push([sh.facility_id, pd, stage, fac.segment, fac.collateral_type, e.pd, e.lgd, e.ead, e.eclBase, e.weightedMultiplier, e.scenarioWeightedEcl, true]);
      reserveRows.push([sh.facility_id, pd, res.eclAmount, res.legacyProvision, res.higherOf, res.llrShortfall, true]);
      brpdRows.push([sh.facility_id, pd, dpd, legacy.classification, legacy.provisioningRate, legacy.provisionAmount, true]);
    }
    await insertRows(client, 'brpd15_legacy',
      ['facility_id','period_date','dpd','classification','provisioning_rate','provision_amount_bdt','is_synthetic'], brpdRows);
    await insertRows(client, 'ecl_results',
      ['facility_id','period_date','stage','segment','collateral_type','pd_applicable','lgd','ead_bdt','ecl_base_bdt','weighted_multiplier','scenario_weighted_ecl_bdt','is_synthetic'], eclRows);
    await insertRows(client, 'reserve_calc',
      ['facility_id','period_date','ecl_amount_bdt','legacy_provision_bdt','higher_of_bdt','llr_shortfall_bdt','is_synthetic'], reserveRows);

    // --- CET1_Transition ---
    await insertRows(client, 'cet1_transition',
      ['transition_year','pct_added_back_to_cet1','sample_day1_impact_bdt','amortised_addback_bdt','is_synthetic'],
      sheet(wb, 'CET1_Transition').map((r) => [
        num(r.transition_year), num(r.pct_added_back_to_cet1), num(r.sample_day1_impact_bdt),
        num(r.amortised_addback_bdt), true,
      ]),
    );

    await client.query('commit');
    console.log('✔ Seed load complete');
  } catch (err) {
    await client.query('rollback');
    throw err;
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('✖ Seed load failed:', err.message);
  process.exit(1);
});
