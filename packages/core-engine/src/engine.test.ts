// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BANGLADESH_PROFILE as BD,
  classifyStage,
  computeEcl,
  weightedMultiplier,
  scenarioWeightsValid,
  classifyLegacy,
  computeReserve,
  buildCet1Schedule,
  runFacility,
  summarizePortfolio,
} from './index.js';
import type { FacilitySnapshot } from './index.js';

test('scenario weights form a valid distribution and weighted multiplier = 1.09', () => {
  assert.equal(scenarioWeightsValid(BD), true);
  assert.ok(Math.abs(weightedMultiplier(BD) - 1.09) < 1e-9);
});

test('staging respects the profile DPD backstops (90 default / 30 SICR)', () => {
  const base: FacilitySnapshot = {
    facilityId: 'F1',
    segment: 'SME',
    collateralType: 'Unsecured',
    ead: 1_000_000,
    dpd: 0,
  };
  assert.equal(classifyStage({ ...base, dpd: 0 }, BD).stage, 1);
  assert.equal(classifyStage({ ...base, dpd: 45 }, BD).stage, 2);
  assert.equal(classifyStage({ ...base, dpd: 120 }, BD).stage, 3);
  assert.equal(classifyStage({ ...base, dpd: 0, forbearanceFlag: true }, BD).stage, 2);
  assert.equal(classifyStage({ ...base, dpd: 0, defaultFlag: true }, BD).stage, 3);
});

test('ECL = PD·LGD·EAD · weighted multiplier (Stage 1 uses 12m PD)', () => {
  const f: FacilitySnapshot = {
    facilityId: 'F2',
    segment: 'Retail',
    collateralType: 'Land / Building',
    ead: 1_000_000,
    dpd: 0,
  };
  const ecl = computeEcl(f, 1, BD);
  // Retail S1 PD 0.015 · LGD 0.30 · 1,000,000 = 4,500 base; ×1.09 = 4,905.
  assert.ok(Math.abs(ecl.eclBase - 4_500) < 1e-6);
  assert.ok(Math.abs(ecl.scenarioWeightedEcl - 4_905) < 1e-6);
  assert.equal(ecl.horizon, '12-month');
});

test('BRPD-15 classification and higher-of / LLR shortfall', () => {
  // DPD 120 → Sub-Standard, 20% rate.
  const legacy = classifyLegacy(120, 1_000_000, BD);
  assert.equal(legacy.classification, 'Sub-Standard (SS)');
  assert.equal(legacy.provisionAmount, 200_000);

  // Legacy 200k vs ECL 50k → higher-of 200k, LLR shortfall 150k.
  const reserve = computeReserve(50_000, 200_000);
  assert.equal(reserve.higherOf, 200_000);
  assert.equal(reserve.llrShortfall, 150_000);

  // ECL above legacy → no shortfall.
  const reserve2 = computeReserve(300_000, 200_000);
  assert.equal(reserve2.higherOf, 300_000);
  assert.equal(reserve2.llrShortfall, 0);
});

test('CET1 schedule follows the 95/85/70/50/25/0 add-back', () => {
  const sched = buildCet1Schedule(1_000_000, BD);
  assert.equal(sched.length, 6);
  assert.equal(sched[0].addBackAmount, 950_000);
  assert.equal(sched[5].addBackAmount, 0);
  assert.equal(sched[5].amortisedBalance, 1_000_000);
});

test('runFacility + portfolio summary aggregate correctly', () => {
  const facilities: FacilitySnapshot[] = [
    { facilityId: 'A', segment: 'Retail', collateralType: 'Land / Building', ead: 1_000_000, dpd: 0 },
    { facilityId: 'B', segment: 'SME', collateralType: 'Unsecured', ead: 500_000, dpd: 120 },
  ];
  const results = facilities.map((f) => runFacility(f, BD));
  const summary = summarizePortfolio(results);
  assert.equal(summary.facilityCount, 2);
  assert.equal(summary.stageCounts[1], 1);
  assert.equal(summary.stageCounts[3], 1);
  assert.equal(summary.totalEad, 1_500_000);
  assert.ok(summary.coverageRatio > 0);
});
