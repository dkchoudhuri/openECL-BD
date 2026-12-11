// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import { useState } from 'react';
import { useTable } from '../data/useTable';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { Card, CardHeader, Stat } from '../components/ui';
import { bdt, bdtFull } from '../lib/format';

/** Overlays at or above this amount require Board approval (FR-MDL-02). */
const MATERIALITY_THRESHOLD = 5_000_000;

const CREATE_ROLES = ['analyst', 'model_owner', 'finance', 'admin'];
const APPROVE_ROLES = ['finance', 'admin'];

interface OverlayRow {
  id: string;
  scope_type: string;
  facility_id: string | null;
  segment: string | null;
  amount_bdt: number;
  rationale: string | null;
  materiality_flag: boolean;
  board_approval_ref: string | null;
  status: string;
  expiry_date: string | null;
  created_by: string | null;
  created_at: string;
}

const STATUS_STYLE: Record<string, string> = {
  submitted: 'bg-amber-50 text-amber-700 ring-amber-200',
  approved: 'bg-brand-50 text-brand-700 ring-brand-200',
  rejected: 'bg-rose-50 text-rose-700 ring-rose-200',
  draft: 'bg-slate-100 text-slate-600 ring-slate-200',
};

export default function Overlays() {
  const { role, session } = useAuth();
  const canCreate = role ? CREATE_ROLES.includes(role) : false;
  const canApprove = role ? APPROVE_ROLES.includes(role) : false;
  const { rows, loading, error, refetch } = useTable<OverlayRow>('overlays', '*', {
    column: 'created_at',
    ascending: false,
  });

  const [scope, setScope] = useState<'facility' | 'segment' | 'run'>('segment');
  const [target, setTarget] = useState('SME');
  const [amount, setAmount] = useState(2_000_000);
  const [rationale, setRationale] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const material = amount >= MATERIALITY_THRESHOLD;
  const total = rows.filter((r) => r.status === 'approved').reduce((a, r) => a + Number(r.amount_bdt), 0);
  const pending = rows.filter((r) => r.status === 'submitted').length;

  async function createOverlay() {
    if (!supabase || !session?.user) return;
    setBusy(true);
    setNotice(null);
    const { error } = await supabase.from('overlays').insert({
      scope_type: scope,
      facility_id: scope === 'facility' ? target : null,
      segment: scope === 'segment' ? target : null,
      amount_bdt: amount,
      rationale: rationale || null,
      materiality_flag: material,
      status: 'submitted',
      created_by: session.user.id,
    });
    if (error) setNotice('Failed: ' + error.message);
    else {
      setNotice(`Overlay submitted${material ? ' — flagged for Board approval (material)' : ''}.`);
      setRationale('');
      refetch();
    }
    setBusy(false);
  }

  async function decide(id: string, status: 'approved' | 'rejected', material: boolean) {
    if (!supabase) return;
    const { error } = await supabase
      .from('overlays')
      .update({
        status,
        board_approval_ref:
          status === 'approved' && material ? `BRD-${new Date().getFullYear()}-${id.slice(0, 4)}` : null,
      })
      .eq('id', id);
    if (error) setNotice('Failed: ' + error.message);
    else refetch();
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-sm font-semibold text-slate-700">Overlays / Post-Model Adjustments</h2>
        <p className="text-xs text-slate-500">
          Documented management overlays with materiality-based Board approval routing (UC-07, FR-MDL-02)
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <Stat label="Approved overlays" value={bdt(total)} accent="brand" sub={`${rows.filter((r) => r.status === 'approved').length} active`} />
        <Stat label="Pending approval" value={String(pending)} accent="amber" />
        <Stat label="Materiality threshold" value={bdt(MATERIALITY_THRESHOLD)} accent="slate" sub="Above ⇒ Board approval" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Create */}
        {canCreate && (
          <Card className="lg:col-span-1">
            <CardHeader title="New overlay" subtitle="Routed by materiality" />
            <div className="space-y-3 p-5">
              <div>
                <label className="text-xs text-slate-600">Scope</label>
                <div className="mt-1 flex overflow-hidden rounded-lg border border-slate-300 text-xs">
                  {(['facility', 'segment', 'run'] as const).map((s) => (
                    <button
                      key={s}
                      onClick={() => setScope(s)}
                      className={`flex-1 px-2 py-1.5 capitalize ${scope === s ? 'bg-brand-600 text-white' : 'bg-white text-slate-600'}`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
              {scope !== 'run' && (
                <div>
                  <label className="text-xs text-slate-600">{scope === 'facility' ? 'Facility ID' : 'Segment'}</label>
                  <input
                    value={target}
                    onChange={(e) => setTarget(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-brand-500 focus:outline-none"
                  />
                </div>
              )}
              <div>
                <label className="text-xs text-slate-600">Amount (BDT)</label>
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm tabular-nums focus:border-brand-500 focus:outline-none"
                />
                <p className={`mt-1 text-xs ${material ? 'text-amber-700' : 'text-slate-400'}`}>
                  {material ? '⚠ Material — requires Board approval' : 'Below materiality threshold'}
                </p>
              </div>
              <div>
                <label className="text-xs text-slate-600">Rationale</label>
                <textarea
                  value={rationale}
                  onChange={(e) => setRationale(e.target.value)}
                  rows={3}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-brand-500 focus:outline-none"
                />
              </div>
              <button
                onClick={createOverlay}
                disabled={busy}
                className="w-full rounded-lg bg-brand-600 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
              >
                {busy ? 'Submitting…' : 'Submit overlay'}
              </button>
              {notice && <p className="text-xs text-slate-600">{notice}</p>}
            </div>
          </Card>
        )}

        {/* List */}
        <Card className={canCreate ? 'lg:col-span-2' : 'lg:col-span-3'}>
          <CardHeader title="Overlay register" subtitle={`${rows.length} overlays`} />
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading…</div>
          ) : error ? (
            <div className="p-8 text-center text-sm text-rose-600">{error}</div>
          ) : rows.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No overlays yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full whitespace-nowrap text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-400">
                    <th className="px-3 py-2.5 sm:px-4 font-medium">Scope</th>
                    <th className="px-3 py-2.5 sm:px-4 text-right font-medium">Amount</th>
                    <th className="px-3 py-2.5 sm:px-4 font-medium">Status</th>
                    <th className="px-3 py-2.5 sm:px-4 font-medium">Board ref</th>
                    <th className="px-3 py-2.5 sm:px-4 font-medium" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="border-b border-slate-50 align-top">
                      <td className="px-3 py-2.5 sm:px-4">
                        <p className="font-medium text-slate-700 capitalize">{r.scope_type}</p>
                        <p className="text-xs text-slate-500">{r.facility_id ?? r.segment ?? 'portfolio'}</p>
                        {r.rationale && <p className="mt-0.5 max-w-xs whitespace-normal text-xs text-slate-400">{r.rationale}</p>}
                      </td>
                      <td className="px-3 py-2.5 sm:px-4 text-right tabular-nums text-slate-700">
                        {bdtFull(Number(r.amount_bdt))}
                        {r.materiality_flag && <span className="ml-1 text-[10px] text-amber-600">MAT</span>}
                      </td>
                      <td className="px-3 py-2.5 sm:px-4">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${STATUS_STYLE[r.status] ?? STATUS_STYLE.draft}`}>
                          {r.status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 sm:px-4 text-xs text-slate-500">{r.board_approval_ref ?? '—'}</td>
                      <td className="px-3 py-2.5 sm:px-4 text-right">
                        {canApprove && r.status === 'submitted' && r.created_by !== session?.user?.id && (
                          <div className="flex justify-end gap-1.5">
                            <button
                              onClick={() => decide(r.id, 'approved', r.materiality_flag)}
                              className="rounded-md bg-brand-600 px-2 py-1 text-xs text-white hover:bg-brand-700"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => decide(r.id, 'rejected', r.materiality_flag)}
                              className="rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                        {canApprove && r.status === 'submitted' && r.created_by === session?.user?.id && (
                          <span className="text-[11px] italic text-slate-400">Awaiting another approver</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
