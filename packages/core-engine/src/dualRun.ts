// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import type { CountryProfile, LegacyResult, ReserveResult } from './types.js';

/**
 * Classify an exposure under the legacy regulatory regime (Bangladesh: BRPD-15)
 * from days-past-due, returning the classification and provisioning rate
 * (SRS FR-TRN-01). The band table comes entirely from the country profile.
 */
export function classifyLegacy(dpd: number, balance: number, profile: CountryProfile): LegacyResult {
  const band = profile.legacyBands.find((b) => dpd >= b.dpdLower && dpd <= b.dpdUpper);
  if (!band) {
    throw new Error(`No legacy band matches DPD ${dpd} in profile ${profile.countryCode}`);
  }
  return {
    classification: band.classification,
    provisioningRate: band.provisioningRate,
    provisionAmount: balance * band.provisioningRate,
  };
}

/**
 * Apply the higher-of provisioning floor and compute the Loan Loss Reserve
 * shortfall (SRS FR-TRN-02/03).
 *
 * The bank books the IFRS 9 ECL allowance; where the legacy provision is larger,
 * the difference is routed to a non-distributable equity reserve (the LLR for
 * Bangladesh), not the income statement.
 */
export function computeReserve(eclAmount: number, legacyProvision: number): ReserveResult {
  const higherOf = Math.max(eclAmount, legacyProvision);
  const llrShortfall = Math.max(0, legacyProvision - eclAmount);
  return { eclAmount, legacyProvision, higherOf, llrShortfall };
}
