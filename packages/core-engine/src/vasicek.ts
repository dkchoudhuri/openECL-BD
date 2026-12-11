// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import { normCdf, normInv } from './stats.js';

/**
 * Vasicek single-factor (ASRF) conditional PD.
 *
 *   PD(z) = Φ[ (Φ⁻¹(PD) − √ρ · z) / √(1 − ρ) ]
 *
 * where ρ is the asset correlation and z is the realised systematic factor for
 * a scenario. Convention: z < 0 is an adverse (downturn) realisation → higher
 * conditional PD; z > 0 is benign → lower conditional PD. Averaging PD(z) over
 * a standard-normal z recovers the through-the-cycle PD.
 */
export function conditionalPd(pd: number, rho: number, z: number): number {
  if (pd <= 0) return 0;
  if (pd >= 1) return 1;
  if (rho <= 0) return pd;
  const p = Math.min(Math.max(pd, 1e-12), 1 - 1e-12);
  return normCdf((normInv(p) - Math.sqrt(rho) * z) / Math.sqrt(1 - rho));
}
