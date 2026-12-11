// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import type { FacilitySnapshot, Segment, LogisticPdModel } from './types.js';

const SEGMENTS: Segment[] = ['Retail', 'SME', 'Corporate', 'Agri/Micro'];

/** Build the model feature vector from a facility snapshot (Retail is the baseline). */
export function pdFeatures(f: Pick<FacilitySnapshot, 'segment' | 'ead' | 'dpd'>): Record<string, number> {
  return {
    dpd: f.dpd,
    log_ead: Math.log(1 + Math.max(0, f.ead)),
    seg_SME: f.segment === 'SME' ? 1 : 0,
    seg_Corporate: f.segment === 'Corporate' ? 1 : 0,
    seg_AgriMicro: f.segment === 'Agri/Micro' ? 1 : 0,
  };
}

/** Apply a fitted scorecard to a feature vector → 12-month PD. */
export function logisticPd(model: LogisticPdModel, features: Record<string, number>): number {
  let s = model.intercept;
  for (const k in model.coeffs) s += model.coeffs[k] * (features[k] ?? 0);
  return 1 / (1 + Math.exp(-s));
}

export const PD_FEATURE_NAMES = ['dpd', 'log_ead', 'seg_SME', 'seg_Corporate', 'seg_AgriMicro'] as const;
export const PD_SEGMENTS = SEGMENTS;
