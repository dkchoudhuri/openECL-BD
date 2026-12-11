// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

// Fits a logistic-regression 12-month PD on the synthetic stage_history, calibrates
// a Vasicek single-factor FLI (asset correlation + per-scenario systematic factor),
// and writes the model-driven Bangladesh country profile (version 'Model-driven') as
// the SOLE, ACTIVE BD profile (the base proxy scaffold is removed), plus model_versions
// rows, and re-expresses the seeded result time series with the model. This is the whole
// portal's source of ECL truth. Illustrative — fitted on synthetic data only.
//
//   npm run db:fit-pd
import 'dotenv/config';
import { createDbClient } from './db.js';
import { runFacility, summarizePortfolio, conditionalPd, logisticPd, pdFeatures, normInv } from '@ecl/core-engine';
import { recomputeSeedResults } from './recompute-seed-results.mjs';

const avg = (rows, col) => rows.reduce((a, r) => a + Number(r[col] ?? 0), 0) / Math.max(1, rows.length);

const SEG = { 'Agri / Micro': 'Agri/Micro', 'Agri/Micro': 'Agri/Micro', Retail: 'Retail', SME: 'SME', Corporate: 'Corporate' };
const FEATURES = ['dpd', 'log_ead', 'seg_SME', 'seg_Corporate', 'seg_AgriMicro'];

// ---- tiny linear algebra ----
function solve(A, b) { // Gauss-Jordan, returns x s.t. A x = b
  const n = b.length;
  const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    [M[c], M[piv]] = [M[piv], M[c]];
    const d = M[c][c] || 1e-12;
    for (let j = c; j <= n; j++) M[c][j] /= d;
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c]; for (let j = c; j <= n; j++) M[r][j] -= f * M[c][j]; }
  }
  return M.map((r) => r[n]);
}

// ---- logistic regression via IRLS with ridge (L2) ----
function fitLogistic(X, y, lambda = 1.0, iters = 50) {
  const n = X.length, k = X[0].length;
  let beta = new Array(k).fill(0);
  for (let it = 0; it < iters; it++) {
    const grad = new Array(k).fill(0);
    const H = Array.from({ length: k }, () => new Array(k).fill(0));
    for (let i = 0; i < n; i++) {
      let z = 0; for (let j = 0; j < k; j++) z += beta[j] * X[i][j];
      const p = 1 / (1 + Math.exp(-z));
      const w = Math.max(p * (1 - p), 1e-6);
      for (let a = 0; a < k; a++) {
        grad[a] += (y[i] - p) * X[i][a];
        for (let b = 0; b < k; b++) H[a][b] += w * X[i][a] * X[i][b];
      }
    }
    // ridge on non-intercept terms (index 0 is intercept)
    for (let a = 1; a < k; a++) { grad[a] -= lambda * beta[a]; H[a][a] += lambda; }
    const step = solve(H, grad);
    let maxStep = 0; for (let a = 0; a < k; a++) { beta[a] += step[a]; maxStep = Math.max(maxStep, Math.abs(step[a])); }
    if (maxStep < 1e-8) break;
  }
  return beta;
}

async function main() {
  const db = createDbClient(); await db.connect();
  console.log('• Connected');

  // ---- build the 12-month-default panel from stage_history ----
  const rows = (await db.query(
    `select sh.facility_id, sh.month_index, sh.dpd, sh.balance_bdt, sh.stage, sh.default_flag, f.segment
     from stage_history sh join facilities f using (facility_id)
     order by sh.facility_id, sh.month_index`,
  )).rows;
  const byFac = new Map();
  for (const r of rows) { (byFac.get(r.facility_id) ?? byFac.set(r.facility_id, []).get(r.facility_id)).push(r); }

  const X = [], y = [];
  for (const arr of byFac.values()) {
    const maxM = arr[arr.length - 1].month_index;
    for (let i = 0; i < arr.length; i++) {
      const t = arr[i];
      if (maxM - t.month_index < 12) continue;            // right-censored
      if (t.stage >= 3 || Number(t.dpd) >= 90) continue;  // already defaulted
      let defaulted = 0;
      for (let j = i + 1; j < arr.length; j++) {
        if (arr[j].month_index > t.month_index + 12) break;
        if (arr[j].stage >= 3 || arr[j].default_flag) { defaulted = 1; break; }
      }
      const seg = SEG[t.segment] || 'Retail';
      X.push([1, Number(t.dpd), Math.log(1 + Math.max(0, Number(t.balance_bdt))),
        seg === 'SME' ? 1 : 0, seg === 'Corporate' ? 1 : 0, seg === 'Agri/Micro' ? 1 : 0]);
      y.push(defaulted);
    }
  }
  const pos = y.reduce((a, b) => a + b, 0);
  console.log(`• Panel: ${y.length} obs, ${pos} defaults (${(100 * pos / y.length).toFixed(1)}%) across ${byFac.size} facilities`);

  const beta = fitLogistic(X, y);
  const model = {
    type: 'logistic', intercept: beta[0],
    coeffs: { dpd: beta[1], log_ead: beta[2], seg_SME: beta[3], seg_Corporate: beta[4], seg_AgriMicro: beta[5] },
    calibratedOn: 'synthetic stage_history (12m outcome, IRLS+L2); intercept prior-corrected to portfolio base rate',
    modelId: 'PD-LOGIT', version: 'v1.0',
  };
  console.log('• Fitted PD shape (covariate effects):', JSON.stringify(model.coeffs, (k, v) => typeof v === 'number' ? +v.toFixed(4) : v));

  // ---- load active BD profile + live facilities ----
  const prof = (await db.query("select parameters from country_profiles where country_code='BD' and is_active")).rows[0].parameters;
  const facs = (await db.query('select facility_id, segment, collateral_type, outstanding_balance_bdt, limit_bdt, interest_rate_pct, dpd_current from facilities')).rows
    .map((f) => ({ facilityId: f.facility_id, segment: SEG[f.segment] || 'Retail', collateralType: f.collateral_type || 'Unsecured', ead: Number(f.outstanding_balance_bdt) || 0, limit: f.limit_bdt != null ? Number(f.limit_bdt) : undefined, interestRatePct: f.interest_rate_pct != null ? Number(f.interest_rate_pct) : undefined, dpd: Number(f.dpd_current) || 0 }));

  // ---- prior correction: the stress subset over-samples defaults, so re-center the
  //      intercept to the portfolio base rate (EAD-weighted proxy 12m PD), keeping the
  //      estimated covariate effects. Shape from data; level anchored — pending real TTC data.
  const segPd = {}; prof.pdParams.forEach((p) => { segPd[p.segment] = p.stage1; });
  let wsum = 0, target = 0;
  for (const f of facs) { wsum += f.ead; target += f.ead * (segPd[f.segment] ?? 0.02); }
  target /= wsum;
  const avgPdAt = (intercept) => { let w = 0, acc = 0; for (const f of facs) { w += f.ead; acc += f.ead * logisticPd({ ...model, intercept }, pdFeatures(f)); } return acc / w; };
  let blo = -25, bhi = 25, bmid = 0;
  for (let i = 0; i < 60; i++) { bmid = (blo + bhi) / 2; (avgPdAt(bmid) > target ? (bhi = bmid) : (blo = bmid)); }
  console.log(`• Prior correction: target base 12m PD ${(target * 100).toFixed(2)}% → intercept ${model.intercept.toFixed(3)} ⇒ ${bmid.toFixed(3)}`);
  model.intercept = bmid;
  for (const s of ['Retail', 'SME', 'Corporate', 'Agri/Micro']) {
    const pd0 = logisticPd(model, pdFeatures({ segment: s, ead: 2e6, dpd: 0 }));
    const pd60 = logisticPd(model, pdFeatures({ segment: s, ead: 2e6, dpd: 60 }));
    console.log(`    ${s.padEnd(11)} PD@dpd0=${(pd0 * 100).toFixed(2)}%  PD@dpd60=${(pd60 * 100).toFixed(2)}%`);
  }

  // ============ MACRO SATELLITE: scenario systematic factor z = f(macro) ============
  const rho = 0.15;
  // 1) realized monthly default HAZARD (incidence) from the stage_history subset
  const months = [...new Set(rows.map((r) => r.month_index))].sort((a, b) => a - b);
  const firstDef = new Map();
  for (const [fid, arr] of byFac) { let m = Infinity; for (const r of arr) if (r.stage >= 3 || r.default_flag) { m = r.month_index; break; } firstDef.set(fid, m); }
  const dr = [];
  for (const t of months) {
    let atRisk = 0, inc = 0;
    for (const [fid, arr] of byFac) { if (!arr.some((r) => r.month_index === t)) continue; const fd = firstDef.get(fid); if (fd >= t) atRisk++; if (fd === t) inc++; }
    if (atRisk > 0) dr.push({ month: t, dr: inc / atRisk });
  }
  const meanDr = Math.max(1e-4, avg(dr, 'dr'));
  const sq = Math.sqrt(rho), sq1 = Math.sqrt(1 - rho), N = byFac.size;
  const Zt = dr.map((d) => ({ month: d.month, z: (normInv(meanDr) - sq1 * normInv(Math.min(0.999, Math.max(0.5 / N, d.dr)))) / sq }));

  // 2) regress implied Z on the base-path macro (GDP, inflation, unemployment)
  const macroRows = (await db.query('select scenario, month_index, gdp_growth_pct, inflation_pct, unemployment_pct from macro_scenarios')).rows;
  const scNames = [...new Set(macroRows.map((m) => m.scenario))];
  const baseName = scNames.find((n) => /base|normal/i.test(n)) || scNames[0];
  const baseByMonth = new Map(); macroRows.filter((m) => m.scenario === baseName).forEach((m) => baseByMonth.set(m.month_index, m));
  const Xr = [], yr = [];
  for (const z of Zt) { const mo = baseByMonth.get(z.month); if (!mo || !Number.isFinite(z.z)) continue; Xr.push([1, Number(mo.gdp_growth_pct), Number(mo.inflation_pct), Number(mo.unemployment_pct)]); yr.push(z.z); }

  const zByScenario = {}; let sat = null;
  if (Xr.length >= 5) {
    const k = 4, XtX = Array.from({ length: k }, () => new Array(k).fill(0)), Xty = new Array(k).fill(0);
    for (let i = 0; i < Xr.length; i++) for (let a = 0; a < k; a++) { Xty[a] += Xr[i][a] * yr[i]; for (let b = 0; b < k; b++) XtX[a][b] += Xr[i][a] * Xr[i][b]; }
    for (let a = 1; a < k; a++) XtX[a][a] += 1e-4;
    const b = solve(XtX, Xty);
    sat = { intercept: b[0], coeffs: { gdp_growth_pct: b[1], inflation_pct: b[2], unemployment_pct: b[3] }, note: 'OLS of Vasicek-implied Z on base-path macro (synthetic, small-sample — illustrative)' };
    const scAvg = {}; for (const n of scNames) { const rs = macroRows.filter((m) => m.scenario === n); scAvg[n] = { gdp: avg(rs, 'gdp_growth_pct'), infl: avg(rs, 'inflation_pct'), unemp: avg(rs, 'unemployment_pct') }; }
    const matchMacro = (pn) => scAvg[scNames.find((n) => n.toLowerCase().startsWith(pn.toLowerCase().split(/[ /]/)[0])) || baseName];
    let raw = prof.scenarios.map((sc) => { const a = matchMacro(sc.name); return { name: sc.name, weight: sc.weight, z: b[0] + b[1] * a.gdp + b[2] * a.infl + b[3] * a.unemp }; });
    const wmean = raw.reduce((acc, r) => acc + r.weight * r.z, 0);          // center: E[Z]=0
    raw = raw.map((r) => ({ ...r, z: r.z - wmean }));
    const zmin = Math.min(...raw.map((r) => r.z));
    const scale = zmin < -1e-6 ? -1.5 / zmin : 1;                            // scale: severe scenario ≈ −1.5
    raw.forEach((r) => { zByScenario[r.name] = r.z * scale; });
    console.log(`• Macro satellite (n=${Xr.length}): Z = ${b[0].toFixed(2)} ${b[1] >= 0 ? '+' : ''}${b[1].toFixed(2)}·gdp ${b[2] >= 0 ? '+' : ''}${b[2].toFixed(2)}·infl ${b[3] >= 0 ? '+' : ''}${b[3].toFixed(2)}·unemp`);
    console.log('  scenario z:', JSON.stringify(Object.fromEntries(Object.entries(zByScenario).map(([k2, v]) => [k2, +v.toFixed(2)]))));
  } else {
    console.log('• Macro satellite: insufficient default incidence → fallback z {Worst:-1.5, Base:0, Best:1.0}');
    prof.scenarios.forEach((sc) => { zByScenario[sc.name] = ({ Worst: -1.5, Best: 1.0 }[sc.name.split(/[ /]/)[0]] ?? 0); });
  }

  // ---- assemble the full model-driven profile ----
  const modelProfile = {
    ...structuredClone(prof), profileVersion: 'Model-driven',
    assetCorrelation: rho, lifetimeHorizonYears: 5, lifetimeTermStructure: true, defaultEir: 0.12, ccf: 0.4,
    pdModel: model, macroSatellite: sat,
    scenarios: prof.scenarios.map((sc) => ({ ...sc, z: zByScenario[sc.name] ?? 0 })),
  };

  // ---- compare proxy vs model-driven ECL ----
  const proxy = summarizePortfolio(facs.map((f) => runFacility(f, prof)));
  const driven = summarizePortfolio(facs.map((f) => runFacility(f, modelProfile)));
  const cr = (n) => 'BDT ' + (n / 1e7).toFixed(2) + ' Cr';
  console.log(`• ECL  proxy=${cr(proxy.totalEcl)} (cov ${(proxy.coverageRatio * 100).toFixed(2)}%)  |  model=${cr(driven.totalEcl)} (cov ${(driven.coverageRatio * 100).toFixed(2)}%)`);

  // ---- persist: the model-driven profile becomes the SOLE, active BD profile ----
  // (No separate proxy 'seed' version is left behind — it would only confuse a client.)
  await db.query(
    `insert into country_profiles (country_code, country_name, version, parameters, effective_date, approver, is_active)
     values ('BD','Bangladesh','Model-driven',$1,current_date,'Pending validation',true)
     on conflict (country_code, version) do update set parameters = excluded.parameters, is_active = true`,
    [JSON.stringify(modelProfile)],
  );
  await db.query("delete from country_profiles where country_code='BD' and version <> 'Model-driven'");
  await db.query("update country_profiles set is_active = (version = 'Model-driven') where country_code='BD'");
  await db.query(
    `insert into model_versions (model_id, version, model_type, effective_date, calibration_window, approver, approved_at) values
       ('PD-LOGIT','v1.0','PD',current_date,'synthetic stage_history (illustrative)','Pending validation',null),
       ('FLI-SAT','v1.0','FLI',current_date,'Vasicek-implied Z on base-path macro (illustrative)','Pending validation',null)
     on conflict (model_id, version) do nothing`,
  );
  // Re-express the seeded result time series with the model so no proxy figures remain.
  await db.query('begin');
  const updated = await recomputeSeedResults(db, modelProfile);
  await db.query('commit');
  console.log(`✔ Wrote sole active profile 'BD / Model-driven' + model_versions; recomputed ${updated} seed result rows`);
  await db.end();
}
main().catch((e) => { console.error('✖', e.message); process.exit(1); });
