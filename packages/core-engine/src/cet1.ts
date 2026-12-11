// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import type { Cet1Year, CountryProfile } from './types.js';

/**
 * Build the multi-year CET1 transitional add-back schedule (SRS FR-TRN-04/05).
 *
 * `day1Impact` is the one-off Day-1 ECL hit to CET1 at adoption. Each year a
 * declining percentage of that impact is added back to CET1 per the country
 * profile's static schedule (Bangladesh: 95/85/70/50/25/0% over Years 1–6).
 */
export function buildCet1Schedule(day1Impact: number, profile: CountryProfile): Cet1Year[] {
  return profile.cet1AddBackSchedule.map((pct, idx) => ({
    year: idx + 1,
    pctAddedBack: pct,
    addBackAmount: day1Impact * pct,
    // Portion of the Day-1 impact NOT added back — i.e. already absorbed into CET1.
    amortisedBalance: day1Impact * (1 - pct),
  }));
}
