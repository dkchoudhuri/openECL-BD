// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import type { CountryProfile, FacilitySnapshot, Stage } from './types.js';
import { pickPd, pickLgd, weightedMultiplier } from './ecl.js';
import { conditionalPd } from './vasicek.js';
import { logisticPd, pdFeatures } from './logistic.js';
import { modelLgd, lgdFeatures } from './lgd.js';
import { modelCcf, ccfFeatures } from './ccf.js';
import { classifyLegacy, computeReserve } from './dualRun.js';

/**
 * A fully transparent, step-by-step derivation of a single facility's ECL under
 * the active profile — every input, coefficient and intermediate value behind
 * the headline number. Mirrors {@link computeEcl} exactly (asserted in tests),
 * so it can be shown on demand without diverging from the booked figure.
 */
export interface PdTerm { name: string; x: number; beta: number; contribution: number; }
export interface ScenarioStep {
  name: string; weight: number; z?: number; pdMultiplier?: number;
  conditionedPd: number; lifetimeEcl?: number;
}
export interface LgdDetail {
  plossTerms: PdTerm[]; plossIntercept: number; ploss: number;
  severityTerms: PdTerm[]; severityIntercept: number; severityBase: number; severity: number;
  downturnFactor?: number; value: number;
}
export interface EclExplanation {
  facilityId: string;
  stage: Stage;
  horizon: '12-month' | 'lifetime';
  pdSource: 'model' | 'lookup';
  lgdSource: 'model' | 'lookup';
  fliMethod: 'vasicek' | 'multiplier';
  ead: { drawn: number; limit?: number; undrawn?: number; ccf?: number; value: number;
         ccfSource?: 'model' | 'flat' | 'none'; ccfTerms?: PdTerm[]; ccfIntercept?: number };
  lgd: number;
  lgdModel?: LgdDetail;
  pd: {
    terms?: PdTerm[]; intercept?: number; linearPredictor?: number;
    pd12: number; lifetimePd?: number; lifetimeHorizonYears?: number; applied: number;
  };
  fli: { rho?: number; scenarios: ScenarioStep[]; weightedConditionedPd?: number };
  lifetime?: { eir: number; horizonYears: number };
  eclBase: number;
  ecl: number;
  legacyClassification: string;
  legacyProvision: number;
  higherOf: number;
  llrShortfall: number;
  notes: string[];
}

export function explainEcl(facility: FacilitySnapshot, stage: Stage, profile: CountryProfile): EclExplanation {
  // --- LGD: fitted two-stage model, or the flat collateral lookup ---
  const lgdUseModel = Boolean(profile.lgdModel);
  let lgd: number;
  let lgdModelDetail: LgdDetail | undefined;
  if (lgdUseModel && profile.lgdModel) {
    const lx = lgdFeatures(facility);
    const m = profile.lgdModel;
    const r = modelLgd(m, lx);
    const mkTerms = (coeffs: Record<string, number>) => Object.entries(coeffs).map(([name, beta]) => ({ name, x: lx[name] ?? 0, beta, contribution: beta * (lx[name] ?? 0) }));
    lgd = r.lgd;
    lgdModelDetail = {
      plossTerms: mkTerms(m.ploss.coeffs), plossIntercept: m.ploss.intercept, ploss: r.ploss,
      severityTerms: mkTerms(m.severity.coeffs), severityIntercept: m.severity.intercept, severityBase: r.severityBase, severity: r.severity,
      downturnFactor: m.downturnFactor, value: r.lgd,
    };
  } else {
    lgd = pickLgd(profile, facility.collateralType);
  }

  // --- EAD: drawn + CCF · undrawn. CCF from a fitted model, the flat factor, or none. ---
  const drawn = facility.ead;
  const limit = facility.limit;
  let ccf: number | undefined;
  let ccfSource: 'model' | 'flat' | 'none' = 'none';
  let ccfTerms: PdTerm[] | undefined;
  let ccfIntercept: number | undefined;
  let undrawn: number | undefined;
  let ead = drawn;
  if (limit != null) {
    undrawn = Math.max(0, limit - drawn);
    if (profile.ccfModel) {
      const cx = ccfFeatures({ ead: drawn, limit, segment: facility.segment });
      ccf = modelCcf(profile.ccfModel, cx);
      ccfSource = 'model';
      ccfIntercept = profile.ccfModel.intercept;
      ccfTerms = Object.entries(profile.ccfModel.coeffs).map(([name, beta]) => ({ name, x: cx[name] ?? 0, beta, contribution: beta * (cx[name] ?? 0) }));
    } else if (profile.ccf != null) {
      ccf = profile.ccf;
      ccfSource = 'flat';
    }
    if (ccf != null) ead = drawn + ccf * undrawn;
  }

  // --- PD (logistic scorecard or flat lookup) ---
  const useModel = Boolean(profile.pdModel);
  let terms: PdTerm[] | undefined;
  let intercept: number | undefined;
  let linearPredictor: number | undefined;
  let pd12: number;
  if (useModel && profile.pdModel) {
    const feats = pdFeatures(facility);
    intercept = profile.pdModel.intercept;
    terms = Object.entries(profile.pdModel.coeffs).map(([name, beta]) => ({ name, x: feats[name] ?? 0, beta, contribution: beta * (feats[name] ?? 0) }));
    linearPredictor = intercept + terms.reduce((a, t) => a + t.contribution, 0);
    pd12 = logisticPd(profile.pdModel, feats);
  } else {
    pd12 = pickPd(profile, facility.segment, 1);
  }

  const useVasicek = profile.assetCorrelation != null && profile.scenarios.some((s) => s.z != null);
  const rho = profile.assetCorrelation ?? 0;
  const cond = (p: number, s: { z?: number; pdMultiplier: number }) =>
    useVasicek ? conditionalPd(p, rho, s.z ?? 0) : Math.min(1, p * s.pdMultiplier);

  const T = Math.max(1, Math.round(profile.lifetimeHorizonYears ?? 1));
  const scenarios: ScenarioStep[] = [];
  const notes: string[] = [];
  let applied: number;
  let lifetimePd: number | undefined;
  let eclBase: number;
  let ecl: number;
  let lifetime: { eir: number; horizonYears: number } | undefined;

  if (stage === 3) {
    applied = 1;
    eclBase = lgd * ead;
    ecl = useVasicek ? lgd * ead : lgd * ead * weightedMultiplier(profile);
    profile.scenarios.forEach((s) => scenarios.push({ name: s.name, weight: s.weight, z: s.z, pdMultiplier: s.pdMultiplier, conditionedPd: 1 }));
    notes.push('Stage 3 (credit-impaired): PD = 100%; ECL = LGD × EAD.');
  } else if (stage === 1) {
    applied = pd12;
    eclBase = pd12 * lgd * ead;
    let w = 0;
    for (const s of profile.scenarios) { const c = cond(pd12, s); scenarios.push({ name: s.name, weight: s.weight, z: s.z, pdMultiplier: s.pdMultiplier, conditionedPd: c }); w += s.weight * c; }
    ecl = w * lgd * ead;
  } else {
    lifetimePd = useModel ? 1 - Math.pow(1 - pd12, T) : pickPd(profile, facility.segment, 2);
    applied = lifetimePd;
    eclBase = lifetimePd * lgd * ead;
    if (profile.lifetimeTermStructure) {
      const eir = facility.interestRatePct != null ? facility.interestRatePct / 100 : profile.defaultEir ?? 0.1;
      lifetime = { eir, horizonYears: T };
      let total = 0;
      for (const s of profile.scenarios) {
        const h = Math.min(0.999999, cond(pd12, s));
        let e = 0;
        for (let t = 1; t <= T; t++) e += (Math.pow(1 - h, t - 1) * h * lgd * ead) / Math.pow(1 + eir, t);
        scenarios.push({ name: s.name, weight: s.weight, z: s.z, pdMultiplier: s.pdMultiplier, conditionedPd: h, lifetimeEcl: e });
        total += s.weight * e;
      }
      ecl = total;
      notes.push(`Lifetime ECL = Σ_scenario weight · Σ_{t=1..${T}} (1−h)^{t−1}·h·LGD·EAD ÷ (1+EIR)^t, where h is the scenario-conditioned 12-month hazard.`);
    } else {
      let w = 0;
      for (const s of profile.scenarios) { const c = cond(lifetimePd, s); scenarios.push({ name: s.name, weight: s.weight, z: s.z, pdMultiplier: s.pdMultiplier, conditionedPd: c }); w += s.weight * c; }
      ecl = w * lgd * ead;
    }
  }

  const weightedConditionedPd = !(stage === 2 && profile.lifetimeTermStructure) && lgd * ead > 0 ? ecl / (lgd * ead) : undefined;
  if (useModel) notes.push('PD is the logistic scorecard 12-month PD: pd12 = 1 ÷ (1 + e^−(intercept + Σ βₖ·xₖ)).');
  if (useVasicek) notes.push('Scenario conditioning (Vasicek ASRF): PD(z) = Φ[(Φ⁻¹(PD) − √ρ·z) ÷ √(1−ρ)]; z by scenario from the macro satellite.');
  if (ccfSource === 'model') notes.push('CCF is the fitted model σ(intercept + Σ βₖ·xₖ); EAD = drawn + CCF × (limit − drawn).');
  else if (ccf != null && limit != null) notes.push('EAD = drawn + CCF × (limit − drawn).');
  if (lgdUseModel) notes.push('LGD is the two-stage model: LGD = P(loss) × severity, severity downturn-calibrated; each stage is σ(intercept + Σ βₖ·xₖ).');

  // Dual run uses the drawn (outstanding) balance for the legacy regime, consistent with the engine.
  const legacy = classifyLegacy(facility.dpd, drawn, profile);
  const reserve = computeReserve(ecl, legacy.provisionAmount);

  return {
    facilityId: facility.facilityId, stage, horizon: stage === 1 ? '12-month' : 'lifetime',
    pdSource: useModel ? 'model' : 'lookup', lgdSource: lgdUseModel ? 'model' : 'lookup', fliMethod: useVasicek ? 'vasicek' : 'multiplier',
    ead: { drawn, limit, undrawn, ccf, value: ead, ccfSource, ccfTerms, ccfIntercept }, lgd, lgdModel: lgdModelDetail,
    pd: { terms, intercept, linearPredictor, pd12, lifetimePd, lifetimeHorizonYears: stage === 2 ? T : undefined, applied },
    fli: { rho: useVasicek ? rho : undefined, scenarios, weightedConditionedPd },
    lifetime,
    eclBase, ecl,
    legacyClassification: legacy.classification, legacyProvision: legacy.provisionAmount,
    higherOf: reserve.higherOf, llrShortfall: reserve.llrShortfall,
    notes,
  };
}
