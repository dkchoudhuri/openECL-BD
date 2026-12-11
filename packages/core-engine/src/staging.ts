// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import type { CountryProfile, FacilitySnapshot, StageResult } from './types.js';

/**
 * Classify a facility into Stage 1/2/3 for one period (SRS FR-STG-01).
 *
 * SICR is assessed on risk-of-default, not risk-of-loss (FR-STG-02). The DPD
 * backstops are read from the active country profile — the engine never hard-codes
 * Bangladesh's 90/30 day values (FR-STG-03, FR-DEF-01).
 */
export function classifyStage(
  facility: FacilitySnapshot,
  profile: CountryProfile,
): StageResult {
  const triggers: string[] = [];

  // Stage 3 — defaulted / credit-impaired.
  if (facility.defaultFlag) triggers.push('Default flag set');
  if (facility.dpd >= profile.defaultDpd) {
    triggers.push(`DPD ${facility.dpd} ≥ ${profile.defaultDpd}-day default backstop`);
  }
  if (triggers.length > 0) {
    return { stage: 3, horizon: 'lifetime', triggers };
  }

  // Stage 2 — significant increase in credit risk.
  if (facility.dpd >= profile.sicrDpd) {
    triggers.push(`DPD ${facility.dpd} ≥ ${profile.sicrDpd}-day SICR backstop`);
  }
  if (facility.forbearanceFlag) {
    triggers.push('Forbearance applied (Stage 1→2)');
  }
  if ((facility.sicrIndicatorCount ?? 0) > 0) {
    triggers.push(`${facility.sicrIndicatorCount} qualitative SICR indicator(s)`);
  }
  if (triggers.length > 0) {
    return { stage: 2, horizon: 'lifetime', triggers };
  }

  // Stage 1 — performing.
  return { stage: 1, horizon: '12-month', triggers: ['Performing — no SICR'] };
}
