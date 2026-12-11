// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import {
  BANGLADESH_PROFILE,
  type CountryProfile,
  type FacilitySnapshot,
  type Segment,
  type CollateralType,
} from '@ecl/core-engine';
import { supabase } from '../lib/supabase';

/** DB stores 'Agri / Micro' (spaced); the engine enum is 'Agri/Micro'. */
const SEGMENT_MAP: Record<string, Segment> = {
  'Agri / Micro': 'Agri/Micro',
  'Agri/Micro': 'Agri/Micro',
  Retail: 'Retail',
  SME: 'SME',
  Corporate: 'Corporate',
};

function normSegment(s: string | null): Segment {
  return (s && SEGMENT_MAP[s]) || 'Retail';
}

function normCollateral(c: string | null): CollateralType {
  const valid: CollateralType[] = [
    'Land / Building', 'Cash / FDR', 'Plant & Machinery', 'Inventory / Stock', 'Unsecured',
  ];
  return (c && (valid as string[]).includes(c) ? c : 'Unsecured') as CollateralType;
}

export interface LivePortfolio {
  snapshots: FacilitySnapshot[];
  profile: CountryProfile;
}

/**
 * Loads the active country profile + all facilities from Supabase as engine-ready
 * snapshots. Requires an authenticated session (RLS). Consumers run the engine.
 */
export async function fetchLivePortfolio(): Promise<LivePortfolio> {
  if (!supabase) throw new Error('Supabase is not configured');

  // The seed portfolio is Bangladesh; scope to the active BD profile so that
  // onboarding/activating other countries never breaks this single() lookup.
  const { data: profRow } = await supabase
    .from('country_profiles')
    .select('parameters')
    .eq('country_code', 'BD')
    .eq('is_active', true)
    .maybeSingle();
  const profile = (profRow?.parameters as CountryProfile) ?? BANGLADESH_PROFILE;

  const { data: facs, error } = await supabase
    .from('facilities')
    .select('facility_id, borrower_id, segment, collateral_type, outstanding_balance_bdt, limit_bdt, interest_rate_pct, dpd_current');
  if (error) throw error;

  const snapshots: FacilitySnapshot[] = (facs ?? []).map((f) => ({
    facilityId: f.facility_id as string,
    segment: normSegment(f.segment as string | null),
    collateralType: normCollateral(f.collateral_type as string | null),
    ead: Number(f.outstanding_balance_bdt) || 0,
    limit: f.limit_bdt != null ? Number(f.limit_bdt) : undefined,
    interestRatePct: f.interest_rate_pct != null ? Number(f.interest_rate_pct) : undefined,
    dpd: Number(f.dpd_current) || 0,
  }));

  return { snapshots, profile };
}
