// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import type {
  CountryProfile,
  EclResult,
  FacilitySnapshot,
  Segment,
  CollateralType,
  Stage,
} from './types.js';
import { conditionalPd } from './vasicek.js';
import { logisticPd, pdFeatures } from './logistic.js';
import { modelLgd, lgdFeatures } from './lgd.js';
import { modelCcf, ccfFeatures } from './ccf.js';

/** Look up the PD for a segment at a given stage (Stage 3 PD is typically 1). */
export function pickPd(profile: CountryProfile, segment: Segment, stage: Stage): number {
  const row = profile.pdParams.find((p) => p.segment === segment);
  if (!row) throw new Error(`No PD parameters for segment "${segment}"`);
  return stage === 1 ? row.stage1 : stage === 2 ? row.stage2 : row.stage3;
}

/** Look up the LGD for a collateral type. */
export function pickLgd(profile: CountryProfile, collateralType: CollateralType): number {
  const row = profile.lgdParams.find((l) => l.collateralType === collateralType);
  if (!row) throw new Error(`No LGD parameters for collateral type "${collateralType}"`);
  return row.lgd;
}

/**
 * Forward-looking scenario weighting factor = Σ(weightₛ · pdMultiplierₛ).
 * With the Bangladesh seed scenarios this evaluates to 1.09 (FR-FLI-01, FR-ECL-03).
 */
export function weightedMultiplier(profile: CountryProfile): number {
  return profile.scenarios.reduce((acc, s) => acc + s.weight * s.pdMultiplier, 0);
}

/** Whether the profile's scenario weights are a valid probability distribution. */
export function scenarioWeightsValid(profile: CountryProfile): boolean {
  const sum = profile.scenarios.reduce((acc, s) => acc + s.weight, 0);
  return Math.abs(sum - 1) < 1e-9 && profile.scenarios.length >= profile.minScenarios;
}

/**
 * Compute ECL for one facility at a known stage (SRS FR-ECL-01/03).
 *
 * 12-month PD for Stage 1, lifetime PD for Stage 2/3. ECL = PD · LGD · EAD,
 * then scaled by the forward-looking scenario-weighted multiplier.
 */
export function computeEcl(
  facility: FacilitySnapshot,
  stage: Stage,
  profile: CountryProfile,
): EclResult {
  // --- LGD: fitted two-stage model, or the flat collateral lookup ---
  const lgdSource: 'model' | 'lookup' = profile.lgdModel ? 'model' : 'lookup';
  const lgd = profile.lgdModel
    ? modelLgd(profile.lgdModel, lgdFeatures(facility)).lgd
    : pickLgd(profile, facility.collateralType);

  // --- EAD: drawn + CCF · undrawn. CCF from a fitted model, the flat factor, or none. ---
  const drawn = facility.ead;
  let ccfApplied: number | undefined;
  let ccfSource: 'model' | 'flat' | 'none' = 'none';
  let ead = drawn;
  if (facility.limit != null) {
    const undrawn = Math.max(0, facility.limit - drawn);
    if (profile.ccfModel) {
      ccfApplied = modelCcf(profile.ccfModel, ccfFeatures({ ead: drawn, limit: facility.limit, segment: facility.segment }));
      ccfSource = 'model';
    } else if (profile.ccf != null) {
      ccfApplied = profile.ccf;
      ccfSource = 'flat';
    }
    if (ccfApplied != null) ead = drawn + ccfApplied * undrawn;
  }

  // --- PD: fitted logistic scorecard, or the flat profile lookup ---
  const pdSource: 'model' | 'lookup' = profile.pdModel ? 'model' : 'lookup';
  const pd12 = profile.pdModel
    ? logisticPd(profile.pdModel, pdFeatures(facility))
    : pickPd(profile, facility.segment, 1);

  const useVasicek = profile.assetCorrelation != null && profile.scenarios.some((s) => s.z != null);
  const rho = profile.assetCorrelation ?? 0;
  const fliMethod: 'vasicek' | 'multiplier' = useVasicek ? 'vasicek' : 'multiplier';

  /** Probability-weighted scenario-conditioned PD for a given through-the-cycle PD. */
  const fliWeighted = (p: number): number => {
    if (useVasicek) {
      let acc = 0;
      for (const s of profile.scenarios) acc += s.weight * conditionalPd(p, rho, s.z ?? 0);
      return acc;
    }
    return Math.min(1, p * weightedMultiplier(profile));
  };
  /** Per-scenario conditioned PD (used by the lifetime term structure). */
  const conditioned = (p: number, s: { z?: number; pdMultiplier: number }): number =>
    useVasicek ? conditionalPd(p, rho, s.z ?? 0) : Math.min(1, p * s.pdMultiplier);

  let pd: number; // stage-applicable (lifetime/12m) PD, for display
  let eclBase: number; // unconditioned reference EL
  let scenarioWeightedEcl: number;

  if (stage === 3) {
    // Credit-impaired: PD = 1. Vasicek conditions 1→1 (no uplift); the flat
    // multiplier mode keeps its scalar for backward compatibility.
    pd = 1;
    eclBase = lgd * ead;
    scenarioWeightedEcl = useVasicek ? lgd * ead : lgd * ead * weightedMultiplier(profile);
  } else if (stage === 1) {
    pd = pd12;
    eclBase = pd12 * lgd * ead;
    scenarioWeightedEcl = fliWeighted(pd12) * lgd * ead;
  } else {
    // Stage 2 — lifetime.
    const T = Math.max(1, Math.round(profile.lifetimeHorizonYears ?? 1));
    const pdLifeTtc = profile.pdModel ? 1 - Math.pow(1 - pd12, T) : pickPd(profile, facility.segment, 2);
    pd = pdLifeTtc;
    eclBase = pdLifeTtc * lgd * ead;

    if (profile.lifetimeTermStructure) {
      // Discounted marginal-loss term structure with constant hazard h conditioned per scenario.
      const eir = facility.interestRatePct != null ? facility.interestRatePct / 100 : profile.defaultEir ?? 0.1;
      let acc = 0;
      for (const s of profile.scenarios) {
        const h = Math.min(0.999999, conditioned(pd12, s)); // conditioned 12-month hazard
        let ecl_s = 0;
        for (let t = 1; t <= T; t++) {
          const marginal = Math.pow(1 - h, t - 1) * h; // survive t-1, default in year t
          ecl_s += (marginal * lgd * ead) / Math.pow(1 + eir, t);
        }
        acc += s.weight * ecl_s;
      }
      scenarioWeightedEcl = acc;
    } else {
      // Single lifetime PD, conditioned and weighted (no discounting).
      scenarioWeightedEcl = fliWeighted(pdLifeTtc) * lgd * ead;
    }
  }

  const wm = eclBase > 0 ? scenarioWeightedEcl / eclBase : 1;

  return {
    pd,
    lgd,
    ead,
    eclBase,
    weightedMultiplier: wm,
    scenarioWeightedEcl,
    horizon: stage === 1 ? '12-month' : 'lifetime',
    pdSource,
    pd12,
    fliMethod,
    lgdSource,
    ccfApplied,
    ccfSource,
  };
}
