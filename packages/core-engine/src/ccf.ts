// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import type { Segment, CcfModel } from './types.js';

const sigmoid = (s: number): number => 1 / (1 + Math.exp(-s));

/** CCF model feature vector. Utilisation = drawn/limit is the primary driver. */
export function ccfFeatures(f: { ead: number; limit: number; segment: Segment }): Record<string, number> {
  const util = f.limit > 0 ? Math.min(1, Math.max(0, f.ead / f.limit)) : 1;
  return {
    utilization: util,
    log_limit: Math.log(1 + Math.max(0, f.limit)),
    seg_SME: f.segment === 'SME' ? 1 : 0,
    seg_Corporate: f.segment === 'Corporate' ? 1 : 0,
    seg_AgriMicro: f.segment === 'Agri/Micro' ? 1 : 0,
  };
}

/** Apply a fitted fractional CCF model → credit-conversion factor in [0,1], downturn-calibrated. */
export function modelCcf(model: CcfModel, x: Record<string, number>): number {
  let s = model.intercept;
  for (const k in model.coeffs) s += model.coeffs[k] * (x[k] ?? 0);
  return Math.min(1, sigmoid(s) * (model.downturnFactor ?? 1));
}

export const CCF_FEATURE_NAMES = ['utilization', 'log_limit', 'seg_SME', 'seg_Corporate', 'seg_AgriMicro'] as const;
