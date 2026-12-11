// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import { Fragment, useState } from 'react';
import { useTable } from '../data/useTable';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { Card, CardHeader, Stat, StageBadge } from '../components/ui';
import { bdt, bdtFull, pct } from '../lib/format';

const RUN_ROLES = ['finance', 'admin'];

interface RunRow {
  id: string;
  period_date: string | null;
  profile_version: string | null;
  run_type: string | null;
  status: string | null;
  facility_count: number | null;
  total_ecl: number | null;
  total_higher_of: number | null;
  total_llr: number | null;
  coverage: number | null;
  created_at: string;
  creator: { email: string | null; full_name: string | null } | null;
}

interface StageAgg { stage: number; count: number; ecl: number }

export default function Runs() {
  const { role } = useAuth();
  const canRun = role ? RUN_ROLES.includes(role) : false;
  const { rows, loading, error, refetch } = useTable<RunRow>(
    'calc_runs',
    '*, creator:app_users(email, full_name)',
    { column: 'created_at', ascending: false },
  );

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [openRun, setOpenRun] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<StageAgg[] | null>(null);
  const [snapLoading, setSnapLoading] = useState(false);

  async function runOfficial() {
    if (!supabase) return;
    setBusy(true);
    setNotice(null);
    try {
      const { data, error } = await supabase.functions.invoke('calc-run', { body: {} });
      if (error) throw error;
      setNotice(`Official run created: ${data?.run_id?.slice(0, 8)} · ECL ${bdt(data?.summary?.totalEcl ?? 0)}`);
      refetch();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setNotice(
        `Could not run: ${msg}. If this says the function was not found, deploy it first ` +
        `(npm run edge:prepare → supabase functions deploy calc-run).`,
      );
    } finally {
      setBusy(false);
    }
  }

  async function reproduce(runId: string) {
    if (openRun === runId) { setOpenRun(null); setSnapshot(null); return; }
    setOpenRun(runId);
    setSnapshot(null);
    if (!supabase) return;
    setSnapLoading(true);
    const { data } = await supabase
      .from('ecl_results')
      .select('stage, scenario_weighted_ecl_bdt')
      .eq('run_id', runId);
    const agg: Record<number, StageAgg> = { 1: { stage: 1, count: 0, ecl: 0 }, 2: { stage: 2, count: 0, ecl: 0 }, 3: { stage: 3, count: 0, ecl: 0 } };
    (data ?? []).forEach((r: any) => {
      const s = r.stage as 1 | 2 | 3;
      if (agg[s]) { agg[s].count += 1; agg[s].ecl += Number(r.scenario_weighted_ecl_bdt) || 0; }
    });
    setSnapshot(Object.values(agg));
    setSnapLoading(false);
  }

  const latest = rows[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-700">Calculation runs</h2>
          <p className="text-xs text-slate-500">
            Official, versioned ECL runs with immutable per-facility snapshots — reproduce any historical result (UC-12)
          </p>
        </div>
        {canRun && (
          <button
            onClick={runOfficial}
            disabled={busy}
            className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
          >
            {busy ? 'Running…' : 'Run official calculation'}
          </button>
        )}
      </div>

      {notice && <p className="rounded-md bg-slate-100 px-3 py-2 text-xs text-slate-600">{notice}</p>}

      {latest && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label="Latest run ECL" value={bdt(latest.total_ecl ?? 0)} accent="brand" sub={`Coverage ${pct(latest.coverage ?? 0)}`} />
          <Stat label="Higher-of (booked)" value={bdt(latest.total_higher_of ?? 0)} accent="slate" />
          <Stat label="Loan Loss Reserve" value={bdt(latest.total_llr ?? 0)} accent="rose" />
          <Stat label="Total runs" value={String(rows.length)} accent="slate" sub={`Profile ${latest.profile_version ?? '—'}`} />
        </div>
      )}

      <Card>
        <CardHeader title="Run history" subtitle={`${rows.length} runs`} />
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading…</div>
        ) : error ? (
          <div className="p-8 text-center text-sm text-rose-600">{error}</div>
        ) : rows.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No official runs yet. {canRun ? 'Use “Run official calculation” to create the first.' : 'A finance or admin user can create one.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full whitespace-nowrap text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-400">
                  <th className="px-3 py-2.5 font-medium sm:px-4">Run</th>
                  <th className="px-3 py-2.5 font-medium sm:px-4">Period</th>
                  <th className="px-3 py-2.5 font-medium sm:px-4">Profile</th>
                  <th className="px-3 py-2.5 font-medium sm:px-4">Status</th>
                  <th className="px-3 py-2.5 text-right font-medium sm:px-4">Facilities</th>
                  <th className="px-3 py-2.5 text-right font-medium sm:px-4">ECL</th>
                  <th className="px-3 py-2.5 text-right font-medium sm:px-4">Higher-of</th>
                  <th className="px-3 py-2.5 text-right font-medium sm:px-4">LLR</th>
                  <th className="px-3 py-2.5 font-medium sm:px-4">By</th>
                  <th className="px-3 py-2.5 font-medium sm:px-4" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <Fragment key={r.id}>
                    <tr className="border-b border-slate-50 hover:bg-slate-50/60">
                      <td className="px-3 py-2.5 font-mono text-xs text-slate-500 sm:px-4">{r.id.slice(0, 8)}</td>
                      <td className="px-3 py-2.5 text-slate-600 sm:px-4">{r.period_date}</td>
                      <td className="px-3 py-2.5 text-slate-600 sm:px-4">{r.profile_version}</td>
                      <td className="px-3 py-2.5 sm:px-4">
                        <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">{r.status}</span>
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-slate-600 sm:px-4">{r.facility_count ?? '—'}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums font-medium text-brand-700 sm:px-4">{bdt(r.total_ecl ?? 0)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-slate-600 sm:px-4">{bdt(r.total_higher_of ?? 0)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-rose-600 sm:px-4">{bdt(r.total_llr ?? 0)}</td>
                      <td className="px-3 py-2.5 text-xs text-slate-500 sm:px-4">{r.creator?.full_name ?? r.creator?.email ?? '—'}</td>
                      <td className="px-3 py-2.5 sm:px-4">
                        <button onClick={() => reproduce(r.id)} className="text-xs font-medium text-brand-700 hover:underline">
                          {openRun === r.id ? 'Hide' : 'Reproduce'}
                        </button>
                      </td>
                    </tr>
                    {openRun === r.id && (
                      <tr className="bg-slate-50/60">
                        <td colSpan={10} className="px-4 py-3">
                          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                            Reproduced from snapshot · {r.created_at?.slice(0, 16).replace('T', ' ')} · profile {r.profile_version}
                          </p>
                          {snapLoading ? (
                            <p className="text-xs text-slate-500">Loading snapshot…</p>
                          ) : snapshot ? (
                            <div className="flex flex-wrap gap-2">
                              {snapshot.map((s) => (
                                <div key={s.stage} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5">
                                  <StageBadge stage={s.stage as 1 | 2 | 3} />
                                  <span className="text-xs text-slate-500">{s.count} facilities</span>
                                  <span className="text-xs font-medium text-brand-700">{bdtFull(s.ecl)}</span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-xs text-slate-500">No snapshot rows found for this run.</p>
                          )}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <p className="text-xs text-slate-400">
        Official runs are produced by a Supabase Edge Function that reuses the same calculation engine as the live what-if,
        guaranteeing identical results. Each run’s per-facility figures are stored immutably against its run ID and the country-profile
        version in force, so a historical result can be reproduced exactly even after assumptions change.
      </p>
    </div>
  );
}
