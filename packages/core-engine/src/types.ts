// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

/**
 * Canonical, jurisdiction-agnostic types for the IFRS 9 ECL core engine.
 *
 * Nothing Bangladesh-specific is hard-coded here. Country specifics (thresholds,
 * rate tables, schedules, indicator lists) are supplied at runtime via a
 * {@link CountryProfile}. See SRS §3.1 (Core Engine + Country Configuration).
 */

export type Stage = 1 | 2 | 3;

/** Portfolio segments. Bangladesh uses Retail / SME / Corporate / Agri-Micro. */
export type Segment = 'Retail' | 'SME' | 'Corporate' | 'Agri/Micro';

/** Collateral classes that drive LGD. */
export type CollateralType =
  | 'Land / Building'
  | 'Cash / FDR'
  | 'Plant & Machinery'
  | 'Inventory / Stock'
  | 'Unsecured';

/** The ECL horizon applied to a facility given its stage. */
export type EclHorizon = '12-month' | 'lifetime';

// ---------------------------------------------------------------------------
// Country configuration profile (SRS §3.3 / §10)
// ---------------------------------------------------------------------------

/** PD inputs per segment and stage (12-month PD for Stage 1, lifetime for 2/3). */
export interface PdParam {
  segment: Segment;
  stage1: number; // 12-month PD
  stage2: number; // lifetime PD
  stage3: number; // typically 1.0
}

/** LGD and valuation haircut per collateral type. */
export interface LgdParam {
  collateralType: CollateralType;
  lgd: number;
  haircut: number;
}

/** A forward-looking macroeconomic scenario with its PD multiplier and weight. */
export interface ScenarioParam {
  name: string; // 'Worst' | 'Base / Normal' | 'Best' (free-form per profile)
  pdMultiplier: number;
  weight: number;
  /** Vasicek systematic factor realisation z for this scenario (negative = adverse).
   *  When present (with profile.assetCorrelation) the engine uses the ASRF transform
   *  instead of the flat pdMultiplier. */
  z?: number;
}

/** A fitted logistic-regression PD scorecard (12-month PD). */
export interface LogisticPdModel {
  type: 'logistic';
  intercept: number;
  coeffs: Record<string, number>;
  calibratedOn?: string;
  modelId?: string;
  version?: string;
}

/** A fitted two-stage LGD model: LGD = P(loss | default) × E[severity | loss],
 *  with a downturn calibration applied to severity. Each stage is a (logistic-link)
 *  regression on collateral/segment/size features. */
export interface LgdModel {
  type: 'twostage';
  ploss: { intercept: number; coeffs: Record<string, number> };
  severity: { intercept: number; coeffs: Record<string, number> };
  /** Downturn calibration: multiplier (≥1) applied to severity, capped at 1. */
  downturnFactor?: number;
  calibratedOn?: string;
  modelId?: string;
  version?: string;
}

/** A fitted fractional CCF / loan-equivalent model: CCF = σ(β·x), downturn-calibrated.
 *  Replaces the flat profile.ccf when present; EAD = drawn + CCF(x) · undrawn. */
export interface CcfModel {
  type: 'fractional';
  intercept: number;
  coeffs: Record<string, number>;
  /** Downturn calibration: multiplier (≥1) applied to the CCF, capped at 1. */
  downturnFactor?: number;
  calibratedOn?: string;
  modelId?: string;
  version?: string;
}

/** A legacy-regime (e.g. BRPD-15) classification band keyed on days-past-due. */
export interface LegacyBand {
  classification: string; // e.g. 'Standard / UC', 'Sub-Standard (SS)'
  dpdLower: number;
  dpdUpper: number;
  provisioningRate: number;
}

/**
 * One jurisdiction's complete rule set. Bangladesh is profile #1; a second
 * country is onboarded by authoring another of these against the same schema
 * (SRS FR-CFG-01/02), with no change to the engine.
 */
export interface CountryProfile {
  countryCode: string;
  countryName: string;
  profileVersion: string;
  currency: string;

  /** Quantitative default backstop in days-past-due (Bangladesh: 90). */
  defaultDpd: number;
  /** SICR rebuttable backstop in days-past-due (Bangladesh: 30). */
  sicrDpd: number;
  /** Clean-performance days required to upgrade a stage (Bangladesh: 90; 365 if forborne). */
  upgradeCleanDaysStandard: number;
  upgradeCleanDaysForborne: number;

  pdParams: PdParam[];
  lgdParams: LgdParam[];
  scenarios: ScenarioParam[];
  legacyRegimeName: string; // e.g. 'BRPD Circular No. 15'
  legacyBands: LegacyBand[];

  /** % of the Day-1 ECL impact added back to CET1 in years 1..n (Bangladesh: 95/85/70/50/25/0). */
  cet1AddBackSchedule: number[];

  /** Minimum number of macro scenarios the profile requires (Bangladesh: 3). */
  minScenarios: number;

  // --- Optional model-driven layer (opt-in; absent ⇒ flat proxy behaviour) ---
  /** Vasicek asset correlation ρ. With scenario `z` values, enables ASRF FLI. */
  assetCorrelation?: number;
  /** Lifetime horizon (years) for Stage 2/3 PD term structure. */
  lifetimeHorizonYears?: number;
  /** When true, Stage 2 ECL is a discounted multi-period term structure (EIR-discounted). */
  lifetimeTermStructure?: boolean;
  /** Fallback effective interest rate (decimal) for lifetime discounting. */
  defaultEir?: number;
  /** Credit conversion factor for undrawn commitments → EAD = drawn + ccf·undrawn. */
  ccf?: number;
  /** Fitted logistic PD scorecard; when present it replaces the PD lookup. */
  pdModel?: LogisticPdModel;
  /** Fitted two-stage LGD model; when present it replaces the collateral LGD lookup. */
  lgdModel?: LgdModel;
  /** Fitted CCF model; when present it replaces the flat ccf for undrawn EAD. */
  ccfModel?: CcfModel;
  /** Macro satellite: scenario systematic factor z = intercept + Σ βₖ·macroₖ (for transparency). */
  macroSatellite?: { intercept: number; coeffs: Record<string, number>; note?: string };
}

// ---------------------------------------------------------------------------
// Calculation inputs / outputs
// ---------------------------------------------------------------------------

/** The minimal facility snapshot the engine needs for one period. */
export interface FacilitySnapshot {
  facilityId: string;
  segment: Segment;
  collateralType: CollateralType;
  /** Exposure at default — the outstanding balance in the seed model. */
  ead: number;
  dpd: number;
  /** Optional explicit flags that override / supplement DPD-based staging. */
  defaultFlag?: boolean;
  forbearanceFlag?: boolean;
  /** Number of qualitative SICR indicators triggered (Annex B for Bangladesh). */
  sicrIndicatorCount?: number;
  /** Sanctioned limit — enables CCF-based EAD for undrawn commitments. */
  limit?: number;
  /** Interest rate (%) used as the EIR for lifetime discounting. */
  interestRatePct?: number;
}

export interface StageResult {
  stage: Stage;
  horizon: EclHorizon;
  triggers: string[];
}

export interface EclResult {
  pd: number;
  lgd: number;
  ead: number;
  /** Point-in-time ECL before forward-looking scenario weighting. */
  eclBase: number;
  /** Σ(weightₛ · pdMultiplierₛ) across the profile's scenarios. */
  weightedMultiplier: number;
  /** ECL after applying the scenario-weighted multiplier. */
  scenarioWeightedEcl: number;
  horizon: EclHorizon;
  /** Where the PD came from — a fitted model or the flat profile lookup. */
  pdSource?: 'model' | 'lookup';
  /** The underlying 12-month PD (before lifetime/Stage adjustment). */
  pd12?: number;
  /** Forward-looking method actually applied. */
  fliMethod?: 'vasicek' | 'multiplier';
  /** Where the LGD came from — a fitted model or the flat collateral lookup. */
  lgdSource?: 'model' | 'lookup';
  /** The CCF actually applied to the undrawn limit (model or flat). */
  ccfApplied?: number;
  /** Where the CCF came from. */
  ccfSource?: 'model' | 'flat' | 'none';
}

export interface LegacyResult {
  classification: string;
  provisioningRate: number;
  provisionAmount: number;
}

export interface ReserveResult {
  eclAmount: number;
  legacyProvision: number;
  /** max(ECL, legacy) — the Bangladesh higher-of provisioning floor. */
  higherOf: number;
  /** max(0, legacy − ECL) routed to the non-distributable Loan Loss Reserve. */
  llrShortfall: number;
}

export interface Cet1Year {
  year: number;
  pctAddedBack: number;
  addBackAmount: number;
  /** Remaining Day-1 impact still absorbed (not yet fully phased into CET1). */
  amortisedBalance: number;
}

/** Full per-facility result combining staging, ECL, dual-run and reserve. */
export interface FacilityRunResult {
  facilityId: string;
  staging: StageResult;
  ecl: EclResult;
  legacy: LegacyResult;
  reserve: ReserveResult;
}
