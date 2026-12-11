// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import type { FacilitySnapshot, Segment, CollateralType } from '@ecl/core-engine';

/**
 * Deterministic synthetic sample portfolio for the offline demo. This stands in
 * for the seed workbook until the Supabase data is loaded; the shape matches the
 * engine's FacilitySnapshot exactly, so swapping in real queries changes nothing
 * downstream. All records are synthetic (FR-DEMO-02).
 */

// Tiny seeded PRNG (mulberry32) so the demo portfolio is stable across reloads.
function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const segments: { segment: Segment; weight: number; collateral: CollateralType[] }[] = [
  { segment: 'Retail', weight: 0.4, collateral: ['Land / Building', 'Cash / FDR', 'Unsecured'] },
  { segment: 'SME', weight: 0.3, collateral: ['Land / Building', 'Inventory / Stock', 'Plant & Machinery', 'Unsecured'] },
  { segment: 'Corporate', weight: 0.2, collateral: ['Land / Building', 'Plant & Machinery', 'Cash / FDR'] },
  { segment: 'Agri/Micro', weight: 0.1, collateral: ['Unsecured', 'Land / Building'] },
];

function pickSegment(r: number) {
  let acc = 0;
  for (const s of segments) {
    acc += s.weight;
    if (r <= acc) return s;
  }
  return segments[0];
}

// Realistic-ish DPD distribution: mostly current, a tail into SICR and default.
function sampleDpd(r: number): number {
  if (r < 0.78) return Math.floor(r * 20); // 0–15, performing
  if (r < 0.9) return 30 + Math.floor((r - 0.78) * 400); // 30–77, SICR band
  if (r < 0.96) return 90 + Math.floor((r - 0.9) * 1200); // 90–161, sub-standard
  if (r < 0.99) return 180 + Math.floor((r - 0.96) * 2500); // doubtful
  return 270 + Math.floor((r - 0.99) * 9000); // bad/loss
}

export function buildSamplePortfolio(count = 300): FacilitySnapshot[] {
  const rand = mulberry32(20260618);
  const out: FacilitySnapshot[] = [];
  for (let i = 0; i < count; i++) {
    const seg = pickSegment(rand());
    const collateralType = seg.collateral[Math.floor(rand() * seg.collateral.length)];
    const dpd = sampleDpd(rand());
    // Exposure scaled by segment; corporates are larger.
    const base =
      seg.segment === 'Corporate' ? 25_000_000 :
      seg.segment === 'SME' ? 6_000_000 :
      seg.segment === 'Retail' ? 1_200_000 : 400_000;
    const ead = Math.round(base * (0.4 + rand() * 1.6));
    const utilisation = 0.55 + rand() * 0.4; // drawn / limit
    out.push({
      facilityId: `F-${(i + 1).toString().padStart(4, '0')}`,
      segment: seg.segment,
      collateralType,
      ead,
      limit: Math.round(ead / utilisation),
      interestRatePct: +(8 + rand() * 8).toFixed(1),
      dpd,
      forbearanceFlag: rand() < 0.04,
      sicrIndicatorCount: rand() < 0.06 ? 1 : 0,
    });
  }
  return out;
}
