// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import { useMemo, useState } from 'react';
import { buildCet1Schedule } from '@ecl/core-engine';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
} from 'recharts';
import { usePortfolio } from '../data/usePortfolio';
import { Card, CardHeader, Stat } from '../components/ui';
import { bdt, bdtFull, pct } from '../lib/format';

export default function Cet1() {
  const { profile, summary, loading } = usePortfolio();
  // Day-1 impact proxy: the total ECL allowance at adoption (editable what-if).
  const [day1, setDay1] = useState<number | null>(null);
  const impact = day1 ?? Math.round(summary.totalEcl);

  const schedule = useMemo(() => buildCet1Schedule(impact, profile), [impact, profile]);

  if (loading) {
    return <div className="flex h-64 items-center justify-center text-sm text-slate-500">Loading…</div>;
  }

  const chartData = schedule.map((y) => ({
    name: `Yr ${y.year}`,
    'Added back to CET1': y.addBackAmount,
    'Absorbed into CET1': y.amortisedBalance,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-sm font-semibold text-slate-700">CET1 transitional arrangement</h2>
        <p className="text-xs text-slate-500">
          Irrevocable 5-year add-back of the Day-1 ECL impact (FR-TRN-04/05) · schedule {profile.cet1AddBackSchedule.map((p) => `${p * 100}%`).join(' / ')}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader title="Day-1 impact" subtitle="ECL allowance recognised at adoption" />
          <div className="p-5">
            <p className="text-2xl font-semibold tabular-nums text-slate-800">{bdtFull(impact)}</p>
            <input
              type="range"
              min={Math.round(summary.totalEcl * 0.25)}
              max={Math.round(summary.totalEcl * 2)}
              step={1_000_000}
              value={impact}
              onChange={(e) => setDay1(Number(e.target.value))}
              className="mt-3 w-full accent-brand-600"
            />
            <p className="mt-1 text-xs text-slate-500">Drag to model a different Day-1 impact.</p>
            <button
              onClick={() => setDay1(null)}
              className="mt-3 rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-50"
            >
              Reset to portfolio ECL
            </button>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="CET1 add-back over the transition" subtitle="Relief declines to 0% by Year 6" />
          <div className="p-4">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={chartData} margin={{ left: 10, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis tickFormatter={(v) => bdt(v)} tick={{ fontSize: 11, fill: '#94a3b8' }} width={70} />
                <Tooltip formatter={(v: number) => bdtFull(v)} />
                <Legend />
                <Bar dataKey="Added back to CET1" stackId="a" fill="#147d74" radius={[0, 0, 0, 0]} />
                <Bar dataKey="Absorbed into CET1" stackId="a" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Year 1 relief" value={bdt(schedule[0].addBackAmount)} accent="brand" sub={pct(schedule[0].pctAddedBack, 0)} />
        <Stat label="Year 3 relief" value={bdt(schedule[2].addBackAmount)} sub={pct(schedule[2].pctAddedBack, 0)} />
        <Stat label="Year 6 relief" value={bdt(schedule[5].addBackAmount)} accent="slate" sub={pct(schedule[5].pctAddedBack, 0)} />
        <Stat label="Fully phased in" value={`Year ${schedule.length}`} accent="slate" sub="No further relief" />
      </div>

      <Card>
        <CardHeader title="Transitional schedule" subtitle="Per FR-TRN-05" />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-400">
                <th className="px-5 py-2.5 font-medium">Year from adoption</th>
                <th className="px-5 py-2.5 text-right font-medium">% added back</th>
                <th className="px-5 py-2.5 text-right font-medium">CET1 relief</th>
                <th className="px-5 py-2.5 text-right font-medium">Absorbed into CET1</th>
              </tr>
            </thead>
            <tbody>
              {schedule.map((y) => (
                <tr key={y.year} className="border-b border-slate-50">
                  <td className="px-5 py-2.5 font-medium text-slate-700">Year {y.year}</td>
                  <td className="px-5 py-2.5 text-right tabular-nums text-slate-600">{pct(y.pctAddedBack, 0)}</td>
                  <td className="px-5 py-2.5 text-right tabular-nums text-brand-700">{bdtFull(y.addBackAmount)}</td>
                  <td className="px-5 py-2.5 text-right tabular-nums text-slate-600">{bdtFull(y.amortisedBalance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
