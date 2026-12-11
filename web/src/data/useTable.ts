// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

export interface TableState<T> {
  rows: T[];
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

/**
 * Generic authenticated fetch of a Supabase table. Returns rows + a refetch.
 * Screens perform their own inserts/updates via the supabase client and then
 * call refetch() to refresh.
 */
export function useTable<T = Record<string, unknown>>(
  table: string,
  select = '*',
  order?: { column: string; ascending?: boolean },
): TableState<T> {
  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  const refetch = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    let cancelled = false;
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    let query = supabase.from(table).select(select);
    if (order) query = query.order(order.column, { ascending: order.ascending ?? true });
    query.then(({ data, error }) => {
      if (cancelled) return;
      if (error) setError(error.message);
      else {
        setRows((data ?? []) as T[]);
        setError(null);
      }
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [table, select, order?.column, order?.ascending, nonce]);

  return { rows, loading, error, refetch };
}
