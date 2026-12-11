// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import type {
  CountryProfile,
  FacilitySnapshot,
  FacilityRunResult,
  Stage,
} from './types.js';
import { classifyStage } from './staging.js';
import { computeEcl } from './ecl.js';
import { classifyLegacy, computeReserve } from './dualRun.js';

/**
 * Run the full per-facility pipeline for one period: stage → ECL → legacy
 * provision → higher-of/LLR reserve. This is the unit the UI re-runs live when
 * an analyst changes an assumption (SRS UC-01, FR-ECL/FR-TRN).
 */
export function runFacility(
  facility: FacilitySnapshot,
  profile: CountryProfile,
): FacilityRunResult {
  const staging = classifyStage(facility, profile);
  const ecl = computeEcl(facility, staging.stage, profile);
  const legacy = classifyLegacy(facility.dpd, facility.ead, profile);
  const reserve = computeReserve(ecl.scenarioWeightedEcl, legacy.provisionAmount);

  return { facilityId: facility.facilityId, staging, ecl, legacy, reserve };
}

export interface PortfolioSummary {
  facilityCount: number;
  totalEad: number;
  totalEcl: number;
  totalLegacyProvision: number;
  totalHigherOf: number;
  totalLlrShortfall: number;
  /** ECL / EAD across the book. */
  coverageRatio: number;
  stageCounts: Record<Stage, number>;
  stageEad: Record<Stage, number>;
  stageEcl: Record<Stage, number>;
}

/** Aggregate per-facility results into a portfolio-level summary for dashboards. */
export function summarizePortfolio(results: FacilityRunResult[]): PortfolioSummary {
  const summary: PortfolioSummary = {
    facilityCount: results.length,
    totalEad: 0,
    totalEcl: 0,
    totalLegacyProvision: 0,
    totalHigherOf: 0,
    totalLlrShortfall: 0,
    coverageRatio: 0,
    stageCounts: { 1: 0, 2: 0, 3: 0 },
    stageEad: { 1: 0, 2: 0, 3: 0 },
    stageEcl: { 1: 0, 2: 0, 3: 0 },
  };

  for (const r of results) {
    const stage = r.staging.stage;
    summary.totalEad += r.ecl.ead;
    summary.totalEcl += r.ecl.scenarioWeightedEcl;
    summary.totalLegacyProvision += r.legacy.provisionAmount;
    summary.totalHigherOf += r.reserve.higherOf;
    summary.totalLlrShortfall += r.reserve.llrShortfall;
    summary.stageCounts[stage] += 1;
    summary.stageEad[stage] += r.ecl.ead;
    summary.stageEcl[stage] += r.ecl.scenarioWeightedEcl;
  }

  summary.coverageRatio = summary.totalEad > 0 ? summary.totalEcl / summary.totalEad : 0;
  return summary;
}
