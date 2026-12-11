// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import type { FacilitySnapshot, LgdModel } from './types.js';

const sigmoid = (s: number): number => 1 / (1 + Math.exp(-s));

/** LGD model feature vector from a facility snapshot (Land/Building collateral is the baseline). */
export function lgdFeatures(f: Pick<FacilitySnapshot, 'collateralType' | 'segment' | 'ead'>): Record<string, number> {
  const c = f.collateralType;
  return {
    coll_Cash: c === 'Cash / FDR' ? 1 : 0,
    coll_Plant: c === 'Plant & Machinery' ? 1 : 0,
    coll_Inventory: c === 'Inventory / Stock' ? 1 : 0,
    coll_Unsecured: c === 'Unsecured' ? 1 : 0,
    seg_SME: f.segment === 'SME' ? 1 : 0,
    seg_Corporate: f.segment === 'Corporate' ? 1 : 0,
    seg_AgriMicro: f.segment === 'Agri/Micro' ? 1 : 0,
    log_ead: Math.log(1 + Math.max(0, f.ead)),
  };
}

function linear(intercept: number, coeffs: Record<string, number>, x: Record<string, number>): number {
  let s = intercept;
  for (const k in coeffs) s += coeffs[k] * (x[k] ?? 0);
  return s;
}

/**
 * Apply a fitted two-stage LGD model: LGD = P(loss) × severity, with the downturn
 * calibration applied to severity. Returns the intermediate pieces for transparency.
 */
export function modelLgd(model: LgdModel, x: Record<string, number>): { ploss: number; severityBase: number; severity: number; lgd: number } {
  const ploss = sigmoid(linear(model.ploss.intercept, model.ploss.coeffs, x));
  const severityBase = sigmoid(linear(model.severity.intercept, model.severity.coeffs, x));
  const severity = Math.min(1, severityBase * (model.downturnFactor ?? 1));
  return { ploss, severityBase, severity, lgd: Math.min(1, ploss * severity) };
}

export const LGD_FEATURE_NAMES = ['coll_Cash', 'coll_Plant', 'coll_Inventory', 'coll_Unsecured', 'seg_SME', 'seg_Corporate', 'seg_AgriMicro', 'log_ead'] as const;
