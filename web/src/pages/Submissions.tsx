// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import { useTable } from '../data/useTable';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { Card, CardHeader, Stat } from '../components/ui';

interface SubmissionRow {
  id: string;
  period: string | null;
  submission_type: string | null;
  due_date: string | null;
  filed_date: string | null;
}

const TYPE_LABEL: Record<string, string> = {
  framework: 'Board-approved ECL framework filing',
  statement_of_changes: 'Quarterly statement of changes',
  reconciliation: 'Reconciliation to legacy provision',
  ifrs7: 'IFRS 7 disclosure pack',
};

const FILE_ROLES = ['compliance', 'admin'];

function statusOf(s: SubmissionRow): { label: string; style: string; days: number | null } {
  if (s.filed_date) return { label: 'Filed', style: 'bg-brand-50 text-brand-700 ring-brand-200', days: null };
  if (!s.due_date) return { label: 'Upcoming', style: 'bg-slate-100 text-slate-600 ring-slate-200', days: null };
  const days = Math.ceil((new Date(s.due_date).getTime() - Date.now()) / 86_400_000);
  if (days < 0) return { label: 'Overdue', style: 'bg-rose-50 text-rose-700 ring-rose-200', days };
  if (days <= 30) return { label: 'Due soon', style: 'bg-amber-50 text-amber-700 ring-amber-200', days };
  return { label: 'Upcoming', style: 'bg-slate-100 text-slate-600 ring-slate-200', days };
}

export default function Submissions() {
  const { role } = useAuth();
  const canFile = role ? FILE_ROLES.includes(role) : false;
  const { rows, loading, error, refetch } = useTable<SubmissionRow>('regulatory_submissions', '*', {
    column: 'due_date',
    ascending: true,
  });

  async function markFiled(id: string) {
    if (!supabase) return;
    const { error } = await supabase
      .from('regulatory_submissions')
      .update({ filed_date: new Date().toISOString().slice(0, 10), status: 'filed' })
      .eq('id', id);
    if (!error) refetch();
  }

  const open = rows.filter((r) => !r.filed_date);
  const overdue = open.filter((r) => statusOf(r).label === 'Overdue').length;
  const dueSoon = open.filter((r) => statusOf(r).label === 'Due soon').length;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-sm font-semibold text-slate-700">Regulatory submission calendar</h2>
        <p className="text-xs text-slate-500">
          Country-profile-driven deadlines — Bangladesh's 15 Jul 2026 framework filing and 30-day quarterly submissions (UC-06, FR-GOV-02)
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Open filings" value={String(open.length)} />
        <Stat label="Due within 30 days" value={String(dueSoon)} accent="amber" />
        <Stat label="Overdue" value={String(overdue)} accent={overdue ? 'rose' : 'slate'} />
        <Stat label="Filed" value={String(rows.length - open.length)} accent="brand" />
      </div>

      <Card>
        <CardHeader title="Filings" subtitle={`${rows.length} scheduled`} />
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading…</div>
        ) : error ? (
          <div className="p-8 text-center text-sm text-rose-600">{error}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full whitespace-nowrap text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-400">
                  <th className="px-3 py-2.5 sm:px-4 font-medium">Submission</th>
                  <th className="px-3 py-2.5 sm:px-4 font-medium">Period</th>
                  <th className="px-3 py-2.5 sm:px-4 font-medium">Due</th>
                  <th className="px-3 py-2.5 sm:px-4 font-medium">Status</th>
                  <th className="px-3 py-2.5 sm:px-4 font-medium">Filed</th>
                  <th className="px-3 py-2.5 sm:px-4 font-medium" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const st = statusOf(r);
                  return (
                    <tr key={r.id} className="border-b border-slate-50">
                      <td className="px-3 py-2.5 sm:px-4 min-w-[12rem] whitespace-normal font-medium text-slate-700">
                        {TYPE_LABEL[r.submission_type ?? ''] ?? r.submission_type}
                      </td>
                      <td className="px-3 py-2.5 sm:px-4 text-slate-600">{r.period}</td>
                      <td className="px-3 py-2.5 sm:px-4 text-slate-600">
                        {r.due_date}
                        {st.days !== null && !r.filed_date && (
                          <span className={`ml-1.5 text-xs ${st.days < 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                            ({st.days < 0 ? `${-st.days}d overdue` : `${st.days}d`})
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 sm:px-4">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${st.style}`}>{st.label}</span>
                      </td>
                      <td className="px-3 py-2.5 sm:px-4 text-xs text-slate-500">{r.filed_date ?? '—'}</td>
                      <td className="px-3 py-2.5 sm:px-4 text-right">
                        {canFile && !r.filed_date && (
                          <button
                            onClick={() => markFiled(r.id)}
                            className="rounded-md bg-brand-600 px-2.5 py-1 text-xs text-white hover:bg-brand-700"
                          >
                            Mark filed
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
