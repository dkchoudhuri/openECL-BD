// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normCdf, normInv } from './stats.js';
import { conditionalPd } from './vasicek.js';
import { logisticPd, pdFeatures } from './logistic.js';
import { modelLgd, lgdFeatures } from './lgd.js';
import { modelCcf, ccfFeatures } from './ccf.js';
import { computeEcl } from './ecl.js';
import { explainEcl } from './explain.js';
import { BANGLADESH_PROFILE } from './profiles/bangladesh.js';
import type { CountryProfile, FacilitySnapshot, LogisticPdModel, LgdModel, CcfModel } from './index.js';

const LGD_MODEL: LgdModel = {
  type: 'twostage',
  ploss: { intercept: 0.8, coeffs: { coll_Unsecured: 1.5, coll_Cash: -3.0, seg_SME: 0.2 } },
  severity: { intercept: -1.2, coeffs: { coll_Unsecured: 2.0, coll_Cash: -2.0, seg_SME: 0.1, log_ead: 0 } },
  downturnFactor: 1.1,
};
const CCF_MODEL: CcfModel = {
  type: 'fractional',
  intercept: -0.5, coeffs: { utilization: -1.5, log_limit: 0, seg_SME: 0.3 }, downturnFactor: 1.1,
};

const approx = (a: number, b: number, tol = 1e-3) => Math.abs(a - b) < tol;

test('normCdf / normInv are accurate and inverse', () => {
  assert.ok(approx(normCdf(0), 0.5));
  assert.ok(approx(normCdf(1.959964), 0.975, 1e-4));
  assert.ok(approx(normInv(0.5), 0, 1e-6));
  assert.ok(approx(normInv(0.975), 1.959964, 1e-4));
  assert.ok(approx(normCdf(normInv(0.123)), 0.123, 1e-6));
});

test('Vasicek conditional PD: bounds, monotonicity, anchor', () => {
  const rho = 0.15, pd = 0.03;
  assert.equal(conditionalPd(0, rho, -2), 0);
  assert.equal(conditionalPd(1, rho, -2), 1);
  // adverse (z<0) raises PD; benign (z>0) lowers it
  assert.ok(conditionalPd(pd, rho, -2) > pd);
  assert.ok(conditionalPd(pd, rho, 2) < pd);
  // monotonic decreasing in z
  assert.ok(conditionalPd(pd, rho, -1) > conditionalPd(pd, rho, 1));
  // averaging over the systematic factor recovers the TTC PD (Gauss-Hermite-ish)
  const zs = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5];
  const ws = zs.map((z) => normCdf(z + 0.5) - normCdf(z - 0.5));
  const tot = ws.reduce((a, b) => a + b, 0);
  const mean = zs.reduce((a, z, i) => a + (ws[i] / tot) * conditionalPd(pd, rho, z), 0);
  assert.ok(approx(mean, pd, 5e-3));
});

test('logistic PD scorecard evaluates the sigmoid', () => {
  const m: LogisticPdModel = { type: 'logistic', intercept: -4, coeffs: { dpd: 0.05, log_ead: 0, seg_SME: 0.5, seg_Corporate: 0, seg_AgriMicro: 0 } };
  const f = pdFeatures({ segment: 'SME', ead: 1_000_000, dpd: 0 });
  const expected = 1 / (1 + Math.exp(-(-4 + 0.5)));
  assert.ok(approx(logisticPd(m, f), expected, 1e-9));
  // PD rises with DPD
  const f2 = pdFeatures({ segment: 'SME', ead: 1_000_000, dpd: 60 });
  assert.ok(logisticPd(m, f2) > logisticPd(m, f));
});

test('computeEcl uses model PD + Vasicek when the profile provides them', () => {
  const profile: CountryProfile = {
    ...structuredClone(BANGLADESH_PROFILE),
    assetCorrelation: 0.15,
    lifetimeHorizonYears: 3,
    pdModel: { type: 'logistic', intercept: -4.0, coeffs: { dpd: 0.04, log_ead: 0, seg_SME: 0.4, seg_Corporate: -0.2, seg_AgriMicro: 0.6 } },
    scenarios: [
      { name: 'Worst', pdMultiplier: 1.8, weight: 0.2, z: -1.5 },
      { name: 'Base', pdMultiplier: 1.0, weight: 0.6, z: 0 },
      { name: 'Best', pdMultiplier: 0.65, weight: 0.2, z: 1.0 },
    ],
  };
  const f: FacilitySnapshot = { facilityId: 'F', segment: 'SME', collateralType: 'Unsecured', ead: 1_000_000, dpd: 0 };
  const r = computeEcl(f, 1, profile);
  assert.equal(r.pdSource, 'model');
  assert.equal(r.fliMethod, 'vasicek');
  assert.ok(r.pd > 0 && r.pd < 1);
  assert.ok(r.scenarioWeightedEcl > 0);

  // Stage 2 lifetime PD exceeds the 12-month PD
  const r2 = computeEcl(f, 2, profile);
  assert.ok((r2.pd as number) > (r.pd12 as number));

  // Falls back to flat behaviour without the optional fields
  const flat = computeEcl(f, 1, BANGLADESH_PROFILE);
  assert.equal(flat.pdSource, 'lookup');
  assert.equal(flat.fliMethod, 'multiplier');
});

test('CCF-based EAD adds the converted undrawn commitment', () => {
  const f: FacilitySnapshot = { facilityId: 'F', segment: 'SME', collateralType: 'Unsecured', ead: 600_000, limit: 1_000_000, dpd: 0 };
  const noCcf = computeEcl(f, 1, BANGLADESH_PROFILE); // no profile.ccf
  assert.equal(noCcf.ead, 600_000);
  const withCcf = computeEcl(f, 1, { ...structuredClone(BANGLADESH_PROFILE), ccf: 0.4 });
  assert.equal(withCcf.ead, 600_000 + 0.4 * 400_000); // 760,000
});

test('model LGD: two-stage product, downturn-calibrated', () => {
  const x = lgdFeatures({ collateralType: 'Unsecured', segment: 'SME', ead: 1_000_000 });
  const r = modelLgd(LGD_MODEL, x);
  // ploss = σ(0.8 + 1.5 + 0.2); severity = σ(−1.2 + 2.0 + 0.1) × 1.1
  const ploss = 1 / (1 + Math.exp(-(0.8 + 1.5 + 0.2)));
  const sev = Math.min(1, (1 / (1 + Math.exp(-(-1.2 + 2.0 + 0.1)))) * 1.1);
  assert.ok(approx(r.ploss, ploss, 1e-9));
  assert.ok(approx(r.severity, sev, 1e-9));
  assert.ok(approx(r.lgd, ploss * sev, 1e-9));
  // cash-secured LGD is far lower than unsecured (recovery is high)
  const cash = modelLgd(LGD_MODEL, lgdFeatures({ collateralType: 'Cash / FDR', segment: 'SME', ead: 1_000_000 }));
  assert.ok(cash.lgd < r.lgd);
});

test('model CCF: rises as utilisation falls (more headroom to draw)', () => {
  const low = modelCcf(CCF_MODEL, ccfFeatures({ ead: 200_000, limit: 1_000_000, segment: 'SME' }));  // util 0.2
  const high = modelCcf(CCF_MODEL, ccfFeatures({ ead: 900_000, limit: 1_000_000, segment: 'SME' })); // util 0.9
  assert.ok(low > high);
  assert.ok(low > 0 && low <= 1 && high > 0 && high <= 1);
});

test('computeEcl uses model LGD + model CCF when the profile provides them', () => {
  const profile: CountryProfile = { ...structuredClone(BANGLADESH_PROFILE), lgdModel: LGD_MODEL, ccfModel: CCF_MODEL };
  const f: FacilitySnapshot = { facilityId: 'F', segment: 'SME', collateralType: 'Unsecured', ead: 600_000, limit: 1_000_000, dpd: 0 };
  const r = computeEcl(f, 1, profile);
  assert.equal(r.lgdSource, 'model');
  assert.equal(r.ccfSource, 'model');
  const expectedLgd = modelLgd(LGD_MODEL, lgdFeatures(f)).lgd;
  const expectedCcf = modelCcf(CCF_MODEL, ccfFeatures({ ead: 600_000, limit: 1_000_000, segment: 'SME' }));
  assert.ok(approx(r.lgd, expectedLgd, 1e-9));
  assert.ok(approx(r.ccfApplied as number, expectedCcf, 1e-9));
  assert.ok(approx(r.ead, 600_000 + expectedCcf * 400_000, 1e-3));
  // falls back to flat behaviour without the optional fields
  const flat = computeEcl(f, 1, BANGLADESH_PROFILE);
  assert.equal(flat.lgdSource, 'lookup');
  assert.equal(flat.ccfSource, 'none');
});

test('lifetime term structure discounts marginal losses', () => {
  const base: CountryProfile = {
    ...structuredClone(BANGLADESH_PROFILE),
    pdModel: { type: 'logistic', intercept: -3, coeffs: { dpd: 0.03, log_ead: 0, seg_SME: 0, seg_Corporate: 0, seg_AgriMicro: 0 } },
    lifetimeHorizonYears: 5,
  };
  const f: FacilitySnapshot = { facilityId: 'F', segment: 'SME', collateralType: 'Unsecured', ead: 1_000_000, dpd: 30, interestRatePct: 12 };

  const simple = computeEcl(f, 2, base);                                  // single lifetime PD, undiscounted
  const term = computeEcl(f, 2, { ...base, lifetimeTermStructure: true }); // discounted term structure
  assert.ok(term.scenarioWeightedEcl > 0);
  // discounting + survival makes the term-structure ECL strictly smaller than the undiscounted lifetime EL
  assert.ok(term.scenarioWeightedEcl < simple.scenarioWeightedEcl);
});

test('explainEcl reproduces computeEcl exactly across modes and stages', () => {
  const vas: CountryProfile = {
    ...structuredClone(BANGLADESH_PROFILE),
    assetCorrelation: 0.15, lifetimeHorizonYears: 5, lifetimeTermStructure: true, defaultEir: 0.12, ccf: 0.4,
    pdModel: { type: 'logistic', intercept: -3.2, coeffs: { dpd: 0.03, log_ead: 0, seg_SME: 0.4, seg_Corporate: -0.2, seg_AgriMicro: 0.6 } },
    scenarios: [
      { name: 'Worst', pdMultiplier: 1.8, weight: 0.2, z: -1.5 },
      { name: 'Base', pdMultiplier: 1.0, weight: 0.6, z: 0.16 },
      { name: 'Best', pdMultiplier: 0.65, weight: 0.2, z: 1.03 },
    ],
  };
  // full model layer incl. statistical LGD + CCF
  const vasLgdCcf: CountryProfile = { ...structuredClone(vas), lgdModel: LGD_MODEL, ccfModel: CCF_MODEL };
  const f: FacilitySnapshot = { facilityId: 'F', segment: 'SME', collateralType: 'Land / Building', ead: 600_000, limit: 1_000_000, interestRatePct: 11, dpd: 40 };
  for (const profile of [BANGLADESH_PROFILE, vas, vasLgdCcf]) {
    for (const stage of [1, 2, 3] as const) {
      const e = explainEcl(f, stage, profile);
      const c = computeEcl(f, stage, profile);
      assert.ok(Math.abs(e.ecl - c.scenarioWeightedEcl) < 1e-6, `mismatch stage ${stage}: ${e.ecl} vs ${c.scenarioWeightedEcl}`);
      assert.equal(e.ead.value, c.ead);
      assert.ok(Math.abs(e.lgd - c.lgd) < 1e-9, `LGD mismatch stage ${stage}`);
    }
  }
});
