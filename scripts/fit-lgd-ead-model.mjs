// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

// Fits an illustrative two-stage LGD model and a fractional CCF model on the
// synthetic portfolio, and writes them into the active 'Model-driven' profile so
// the whole portal switches from collateral-table LGD + flat CCF to model-driven
// LGD/EAD. Genuine estimation (logistic IRLS + OLS-on-logit), but on synthetic
// outcomes — production requires real workout & utilisation history.
//
//   npm run db:fit-lgd-ead
import 'dotenv/config';
import { createDbClient } from './db.js';
import {
  lgdFeatures, ccfFeatures, LGD_FEATURE_NAMES, CCF_FEATURE_NAMES,
  runFacility, summarizePortfolio,
} from '@ecl/core-engine';
import { recomputeSeedResults } from './recompute-seed-results.mjs';

const SEG = { 'Agri / Micro': 'Agri/Micro', 'Agri/Micro': 'Agri/Micro', Retail: 'Retail', SME: 'SME', Corporate: 'Corporate' };
const COLL = ['Land / Building', 'Cash / FDR', 'Plant & Machinery', 'Inventory / Stock', 'Unsecured'];
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const sigmoid = (s) => 1 / (1 + Math.exp(-s));
const logit = (p) => Math.log(clamp(p, 1e-3, 1 - 1e-3) / (1 - clamp(p, 1e-3, 1 - 1e-3)));
// deterministic PRNG so the fit is reproducible
function mulberry32(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rnd = mulberry32(20260627);
const gauss = (sd) => sd * Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());

// --- small linear algebra: solve A x = b (Gaussian elimination, partial pivot) ---
function solve(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let piv = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    [M[c], M[piv]] = [M[piv], M[c]];
    const d = M[c][c] || 1e-12;
    for (let r = 0; r < n; r++) { if (r === c) continue; const f = M[r][c] / d; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  return M.map((row, i) => row[n] / (row[i] || 1e-12));
}
// (ridge-regularised) weighted normal equations → β
function wls(X, w, y, lambda = 1e-6) {
  const p = X[0].length, A = Array.from({ length: p }, () => new Array(p).fill(0)), b = new Array(p).fill(0);
  for (let i = 0; i < X.length; i++) { const wi = w ? w[i] : 1; for (let a = 0; a < p; a++) { b[a] += wi * X[i][a] * y[i]; for (let c = 0; c < p; c++) A[a][c] += wi * X[i][a] * X[i][c]; } }
  for (let a = 0; a < p; a++) A[a][a] += lambda;
  return solve(A, b);
}
const ols = (X, y) => wls(X, null, y);
function logisticIRLS(X, y, iters = 30) {
  const p = X[0].length; let beta = new Array(p).fill(0);
  for (let it = 0; it < iters; it++) {
    const w = new Array(X.length), z = new Array(X.length);
    for (let i = 0; i < X.length; i++) { let s = 0; for (let a = 0; a < p; a++) s += beta[a] * X[i][a]; const mu = sigmoid(s), wi = Math.max(mu * (1 - mu), 1e-6); w[i] = wi; z[i] = s + (y[i] - mu) / wi; }
    beta = wls(X, w, z);
  }
  return beta;
}
const designRow = (feat, names) => [1, ...names.map((n) => feat[n] ?? 0)];
const toModel = (beta, names) => ({ intercept: beta[0], coeffs: Object.fromEntries(names.map((n, i) => [n, beta[i + 1]])) });

async function main() {
  const db = createDbClient(); await db.connect();
  const prof = (await db.query("select parameters from country_profiles where country_code='BD' and is_active=true limit 1")).rows[0]?.parameters;
  if (!prof) throw new Error('No active BD profile — run db:fit-pd first');
  const profile = typeof prof === 'string' ? JSON.parse(prof) : prof;
  const facs = (await db.query('select facility_id, segment, collateral_type, outstanding_balance_bdt, limit_bdt, interest_rate_pct, dpd_current from facilities')).rows
    .map((f) => ({ facilityId: f.facility_id, segment: SEG[f.segment] || 'Retail', collateralType: COLL.includes(f.collateral_type) ? f.collateral_type : 'Unsecured', ead: Number(f.outstanding_balance_bdt) || 0, limit: f.limit_bdt != null ? Number(f.limit_bdt) : undefined, interestRatePct: f.interest_rate_pct != null ? Number(f.interest_rate_pct) : undefined, dpd: Number(f.dpd_current) || 0 }));

  // ---------- synthesise illustrative LGD outcomes, then fit the two-stage model ----------
  const baseColl = { 'Land / Building': 0.25, 'Cash / FDR': 0.05, 'Plant & Machinery': 0.40, 'Inventory / Stock': 0.50, Unsecured: 0.80 };
  const segAdj = { Retail: 0, SME: 0.05, Corporate: -0.03, 'Agri/Micro': 0.08 };
  const plossLin = (f) => 1.0 + 2.0 * (f.collateralType === 'Unsecured') + 1.5 * (f.collateralType === 'Inventory / Stock') + 0.8 * (f.collateralType === 'Plant & Machinery') - 2.5 * (f.collateralType === 'Cash / FDR') + 0.2 * (f.segment === 'SME');
  const Xa = [], ya = [], Xs = [], ys = [];   // stage A (loss), stage B (severity | loss)
  for (const f of facs) {
    const x = lgdFeatures(f);
    const loss = rnd() < sigmoid(plossLin(f)) ? 1 : 0;
    Xa.push(designRow(x, LGD_FEATURE_NAMES)); ya.push(loss);
    if (loss) {
      const sevTrue = clamp(baseColl[f.collateralType] + segAdj[f.segment] + 0.01 * (Math.log(1 + f.ead) - 16) + gauss(0.08), 0.02, 0.97);
      Xs.push(designRow(x, LGD_FEATURE_NAMES)); ys.push(logit(sevTrue));
    }
  }
  const lgdModel = {
    type: 'twostage',
    ploss: toModel(logisticIRLS(Xa, ya), LGD_FEATURE_NAMES),
    severity: toModel(ols(Xs, ys), LGD_FEATURE_NAMES),
    downturnFactor: 1.10,
    calibratedOn: 'synthetic outcomes (illustrative) — production requires real workout/recovery history',
    modelId: 'LGD-2STAGE', version: 'v1.0',
  };

  // ---------- synthesise illustrative realised CCF, then fit the fractional model ----------
  const Xc = [], yc = [];
  for (const f of facs) {
    if (f.limit == null || f.limit <= f.ead) continue;
    const util = clamp(f.ead / f.limit, 0, 1);
    const ccfTrue = clamp(0.65 - 0.55 * util + 0.10 * (f.segment === 'SME') + gauss(0.06), 0.03, 0.95);
    Xc.push(designRow(ccfFeatures({ ead: f.ead, limit: f.limit, segment: f.segment }), CCF_FEATURE_NAMES));
    yc.push(logit(ccfTrue));
  }
  const ccfModel = {
    type: 'fractional', ...toModel(ols(Xc, yc), CCF_FEATURE_NAMES), downturnFactor: 1.10,
    calibratedOn: 'synthetic outcomes (illustrative) — production requires real utilisation history',
    modelId: 'CCF-FRAC', version: 'v1.0',
  };

  // ---------- compare proxy vs model LGD/EAD over the live book ----------
  const before = summarizePortfolio(facs.map((f) => runFacility(f, profile)));
  const after = summarizePortfolio(facs.map((f) => runFacility(f, { ...profile, lgdModel, ccfModel })));
  const cr = (n) => 'BDT ' + (n / 1e7).toFixed(2) + ' Cr';
  console.log(`• LGD obs ${ya.length} (losses ${ya.filter(Boolean).length}) · CCF obs ${yc.length}`);
  console.log(`• ECL  table-LGD/flat-CCF = ${cr(before.totalEcl)} (cov ${(before.coverageRatio * 100).toFixed(2)}%, EAD ${cr(before.totalEad)})`);
  console.log(`       model-LGD/model-CCF = ${cr(after.totalEcl)} (cov ${(after.coverageRatio * 100).toFixed(2)}%, EAD ${cr(after.totalEad)})`);

  // ---------- persist into the active profile + register the models, then recompute ----------
  profile.lgdModel = lgdModel; profile.ccfModel = ccfModel;
  await db.query("update country_profiles set parameters=$1 where country_code='BD' and is_active=true", [JSON.stringify(profile)]);
  await db.query(
    `insert into model_versions (model_id, version, model_type, effective_date, calibration_window, approver, approved_at) values
       ('LGD-2STAGE','v1.0','LGD',current_date,'synthetic workout outcomes (illustrative)','Pending validation',null),
       ('CCF-FRAC','v1.0','EAD',current_date,'synthetic utilisation outcomes (illustrative)','Pending validation',null)
     on conflict (model_id, version) do nothing`,
  );
  await db.query('begin');
  const n = await recomputeSeedResults(db, profile);
  await db.query('commit');
  console.log(`✔ Wrote lgdModel + ccfModel into 'Model-driven' profile, registered LGD-2STAGE/CCF-FRAC, recomputed ${n} seed rows`);
  await db.end();
}
main().catch((e) => { console.error('✖', e.message); process.exit(1); });
