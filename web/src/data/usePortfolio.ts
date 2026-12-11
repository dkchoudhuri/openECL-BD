// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import { useEffect, useMemo, useState } from 'react';
import {
  BANGLADESH_PROFILE,
  runFacility,
  summarizePortfolio,
  type CountryProfile,
  type FacilityRunResult,
  type FacilitySnapshot,
  type PortfolioSummary,
} from '@ecl/core-engine';
import { supabase } from '../lib/supabase';
import { buildSamplePortfolio } from './sample';
import { fetchLivePortfolio } from './live';

export interface PortfolioState {
  snapshots: FacilitySnapshot[];
  profile: CountryProfile;
  results: FacilityRunResult[];
  summary: PortfolioSummary;
  loading: boolean;
  /** 'live' = Supabase data; 'sample' = embedded synthetic fallback. */
  source: 'live' | 'sample';
  error: string | null;
}

interface RawState {
  snapshots: FacilitySnapshot[];
  profile: CountryProfile;
  loading: boolean;
  source: 'live' | 'sample';
  error: string | null;
}

/**
 * Loads the portfolio snapshots + active country profile (live Supabase when
 * configured and authenticated; embedded sample otherwise) and runs the engine.
 * Exposes raw snapshots + profile so screens can recompute with edited inputs.
 */
export function usePortfolio(): PortfolioState {
  const [raw, setRaw] = useState<RawState>(() => ({
    snapshots: buildSamplePortfolio(),
    profile: BANGLADESH_PROFILE,
    loading: Boolean(supabase),
    source: 'sample',
    error: null,
  }));

  useEffect(() => {
    let cancelled = false;
    if (!supabase) return;

    (async () => {
      try {
        const { snapshots, profile } = await fetchLivePortfolio();
        if (!cancelled) setRaw({ snapshots, profile, loading: false, source: 'live', error: null });
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        if (!cancelled) {
          setRaw({
            snapshots: buildSamplePortfolio(),
            profile: BANGLADESH_PROFILE,
            loading: false,
            source: 'sample',
            error: msg,
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const { results, summary } = useMemo(() => {
    const results = raw.snapshots.map((s) => runFacility(s, raw.profile));
    return { results, summary: summarizePortfolio(results) };
  }, [raw.snapshots, raw.profile]);

  return { ...raw, results, summary };
}
