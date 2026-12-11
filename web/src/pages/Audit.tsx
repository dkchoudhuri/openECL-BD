// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import { useState } from 'react';
import { useTable } from '../data/useTable';
import { Card, CardHeader } from '../components/ui';

interface AuditRow {
  id: number;
  entity: string;
  entity_id: string | null;
  action: string;
  reason: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  at: string;
  actor_user: { email: string | null; full_name: string | null } | null;
}

function delta(before: Record<string, unknown> | null, after: Record<string, unknown> | null): string {
  if (!before && !after) return '—';
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
  return [...keys]
    .map((k) => `${k}: ${String(before?.[k] ?? '∅')} → ${String(after?.[k] ?? '∅')}`)
    .join(', ');
}

export default function Audit() {
  const { rows, loading, error } = useTable<AuditRow>(
    'audit_log',
    'id, entity, entity_id, action, reason, before, after, at, actor_user:app_users(email, full_name)',
    { column: 'at', ascending: false },
  );
  const [q, setQ] = useState('');

  const filtered = rows.filter(
    (r) =>
      !q ||
      r.action.toLowerCase().includes(q.toLowerCase()) ||
      (r.entity_id ?? '').toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-700">Audit trail</h2>
          <p className="text-xs text-slate-500">
            Immutable, append-only log of every override and governed change (FR-GOV-04/05, NFR-AUD-01)
          </p>
        </div>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Filter by action or entity…"
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        />
      </div>

      <Card>
        <CardHeader title="Events" subtitle={`${filtered.length} entries`} />
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading…</div>
        ) : error ? (
          <div className="p-8 text-center text-sm text-rose-600">{error}</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No audit events yet. Apply a stage override on the Staging screen to generate one.
          </div>
        ) : (
          <div className="max-h-[68vh] overflow-auto">
            <table className="w-full whitespace-nowrap text-sm">
              <thead className="sticky top-0 bg-white">
                <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-400">
                  <th className="px-3 py-2.5 sm:px-4 font-medium">When</th>
                  <th className="px-3 py-2.5 sm:px-4 font-medium">Actor</th>
                  <th className="px-3 py-2.5 sm:px-4 font-medium">Action</th>
                  <th className="px-3 py-2.5 sm:px-4 font-medium">Entity</th>
                  <th className="px-3 py-2.5 sm:px-4 font-medium">Change</th>
                  <th className="px-3 py-2.5 sm:px-4 font-medium">Rationale</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id} className="border-b border-slate-50 align-top">
                    <td className="whitespace-nowrap px-3 py-2.5 sm:px-4 text-xs text-slate-500">
                      {new Date(r.at).toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5 sm:px-4 text-xs text-slate-600">
                      {r.actor_user?.full_name ?? r.actor_user?.email ?? '—'}
                    </td>
                    <td className="px-3 py-2.5 sm:px-4">
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {r.action}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 sm:px-4 text-xs text-slate-600">
                      {r.entity}
                      {r.entity_id ? ` · ${r.entity_id}` : ''}
                    </td>
                    <td className="px-3 py-2.5 sm:px-4 min-w-[12rem] whitespace-normal text-xs text-slate-600">{delta(r.before, r.after)}</td>
                    <td className="px-3 py-2.5 sm:px-4 min-w-[12rem] whitespace-normal text-xs text-slate-500">{r.reason ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
