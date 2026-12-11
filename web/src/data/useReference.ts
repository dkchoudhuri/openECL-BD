// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

export interface Borrower {
  borrower_id: string;
  borrower_name: string | null;
  segment: string | null;
  sector: string | null;
  internal_rating: string | null;
  external_rating: string | null;
  related_party_flag: boolean | null;
}
export interface FacilityMeta {
  facility_id: string;
  borrower_id: string | null;
  product_type: string | null;
  currency: string | null;
  origination_date: string | null;
  limit_bdt: number | null;
  interest_rate_pct: number | null;
}
export interface Collateral {
  collateral_id: string;
  facility_id: string | null;
  type: string | null;
  valuation_date: string | null;
  valuation_amount_bdt: number | null;
  haircut_pct: number | null;
  adjusted_value_bdt: number | null;
}

export interface ReferenceData {
  borrowers: Record<string, Borrower>;
  facilityMeta: Record<string, FacilityMeta>;
  collateralByFacility: Record<string, Collateral[]>;
  loading: boolean;
}

/**
 * One-time bulk load of borrowers, facility terms, and collateral, keyed for
 * O(1) lookup. Powers the staging detail drill-ins. Empty (and not loading) when
 * Supabase isn't configured, so the UI degrades gracefully in demo mode.
 */
export function useReference(): ReferenceData {
  const [state, setState] = useState<ReferenceData>({
    borrowers: {},
    facilityMeta: {},
    collateralByFacility: {},
    loading: Boolean(supabase),
  });

  useEffect(() => {
    let cancelled = false;
    if (!supabase) return;

    (async () => {
      const [b, f, c] = await Promise.all([
        supabase.from('borrowers').select('borrower_id, borrower_name, segment, sector, internal_rating, external_rating, related_party_flag'),
        supabase.from('facilities').select('facility_id, borrower_id, product_type, currency, origination_date, limit_bdt, interest_rate_pct'),
        supabase.from('collateral').select('collateral_id, facility_id, type, valuation_date, valuation_amount_bdt, haircut_pct, adjusted_value_bdt'),
      ]);
      if (cancelled) return;

      const borrowers: Record<string, Borrower> = {};
      (b.data ?? []).forEach((r) => { borrowers[r.borrower_id as string] = r as Borrower; });
      const facilityMeta: Record<string, FacilityMeta> = {};
      (f.data ?? []).forEach((r) => { facilityMeta[r.facility_id as string] = r as FacilityMeta; });
      const collateralByFacility: Record<string, Collateral[]> = {};
      (c.data ?? []).forEach((r) => {
        const fid = r.facility_id as string;
        (collateralByFacility[fid] ??= []).push(r as Collateral);
      });

      setState({ borrowers, facilityMeta, collateralByFacility, loading: false });
    })();

    return () => { cancelled = true; };
  }, []);

  return state;
}
