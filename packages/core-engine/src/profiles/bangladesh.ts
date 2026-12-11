// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import type { CountryProfile } from '../types.js';

/**
 * Bangladesh country configuration profile (SRS §10 worked example).
 *
 * Every value here originates from the Bangladesh Bank regulatory baseline and
 * the accompanying synthetic seed workbook's `Assumptions` sheet. These are
 * ILLUSTRATIVE inputs — partner-bank PD/LGD models and the exact BRPD-15 rate
 * table replace them once real data is available (FR-ECL-07).
 *
 * This object is the *seed* for the `country_profiles` table; at runtime the
 * engine reads whichever versioned profile the calculation run references, so
 * nothing below is special-cased inside the engine itself (FR-CFG-01).
 */
export const BANGLADESH_PROFILE: CountryProfile = {
  countryCode: 'BD',
  countryName: 'Bangladesh',
  profileVersion: 'base',
  currency: 'BDT',

  defaultDpd: 90,
  sicrDpd: 30,
  upgradeCleanDaysStandard: 90,
  upgradeCleanDaysForborne: 365,

  // Assumptions sheet, block A — PD by segment & stage (Stage 3 PD = 1).
  pdParams: [
    { segment: 'Retail', stage1: 0.015, stage2: 0.085, stage3: 1 },
    { segment: 'SME', stage1: 0.03, stage2: 0.14, stage3: 1 },
    { segment: 'Corporate', stage1: 0.012, stage2: 0.07, stage3: 1 },
    { segment: 'Agri/Micro', stage1: 0.045, stage2: 0.18, stage3: 1 },
  ],

  // Assumptions sheet, block B — LGD & haircut by collateral type.
  lgdParams: [
    { collateralType: 'Land / Building', lgd: 0.3, haircut: 0.3 },
    { collateralType: 'Cash / FDR', lgd: 0.05, haircut: 0.05 },
    { collateralType: 'Plant & Machinery', lgd: 0.55, haircut: 0.4 },
    { collateralType: 'Inventory / Stock', lgd: 0.65, haircut: 0.5 },
    { collateralType: 'Unsecured', lgd: 0.85, haircut: 0 },
  ],

  // Assumptions sheet, block C — FLI scenarios (weights sum to 1).
  scenarios: [
    { name: 'Worst', pdMultiplier: 1.8, weight: 0.2 },
    { name: 'Base / Normal', pdMultiplier: 1.0, weight: 0.6 },
    { name: 'Best', pdMultiplier: 0.65, weight: 0.2 },
  ],

  // Assumptions sheet, block D — BRPD-15 legacy classification & provisioning.
  legacyRegimeName: 'BRPD Circular No. 15',
  legacyBands: [
    { classification: 'Standard / UC', dpdLower: 0, dpdUpper: 89, provisioningRate: 0.01 },
    { classification: 'Sub-Standard (SS)', dpdLower: 90, dpdUpper: 179, provisioningRate: 0.2 },
    { classification: 'Doubtful (DF)', dpdLower: 180, dpdUpper: 269, provisioningRate: 0.5 },
    { classification: 'Bad/Loss (BL)', dpdLower: 270, dpdUpper: 999999, provisioningRate: 1 },
  ],

  // FR-TRN-05 — 5-year CET1 add-back schedule (Years 1–6).
  cet1AddBackSchedule: [0.95, 0.85, 0.7, 0.5, 0.25, 0],

  minScenarios: 3,
};
