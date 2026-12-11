// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
  Legend,
} from 'recharts';
import { usePortfolio } from '../data/usePortfolio';
import { Card, CardHeader, Stat, StageBadge } from '../components/ui';
import { bdt, bdtFull, pct } from '../lib/format';

const stageColors = ['#1f9c8f', '#d99a13', '#d1495b'];

export default function Dashboard() {
  const { results, summary, loading, source, error } = usePortfolio();

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-slate-500">
        Loading portfolio…
      </div>
    );
  }

  const stageData = [1, 2, 3].map((s) => ({
    name: `Stage ${s}`,
    count: summary.stageCounts[s as 1 | 2 | 3],
    ecl: summary.stageEcl[s as 1 | 2 | 3],
    ead: summary.stageEad[s as 1 | 2 | 3],
  }));

  const dualRunData = [
    { name: 'IFRS 9 ECL', value: summary.totalEcl },
    { name: 'BRPD-15 legacy', value: summary.totalLegacyProvision },
    { name: 'Higher-of (booked)', value: summary.totalHigherOf },
  ];

  const topByEcl = [...results]
    .sort((a, b) => b.ecl.scenarioWeightedEcl - a.ecl.scenarioWeightedEcl)
    .slice(0, 8);

  return (
    <div className="space-y-6">
      {/* Data source indicator */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-slate-700">Portfolio overview</h2>
          <p className="text-xs text-slate-500">As-of latest snapshot · scenario-weighted ECL</p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${
            source === 'live'
              ? 'bg-brand-50 text-brand-700 ring-brand-200'
              : 'bg-amber-50 text-amber-700 ring-amber-200'
          }`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${source === 'live' ? 'bg-brand-500' : 'bg-amber-500'}`} />
          {source === 'live' ? 'Live Supabase data' : 'Embedded sample'}
          {error ? ' · live unavailable' : ''}
        </span>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Stat label="Total exposure (EAD)" value={bdt(summary.totalEad)} sub={`${summary.facilityCount} facilities`} />
        <Stat label="IFRS 9 ECL" value={bdt(summary.totalEcl)} accent="brand" sub={`Coverage ${pct(summary.coverageRatio)}`} />
        <Stat label="BRPD-15 provision" value={bdt(summary.totalLegacyProvision)} accent="slate" />
        <Stat label="Higher-of (booked)" value={bdt(summary.totalHigherOf)} accent="slate" />
        <Stat label="Loan Loss Reserve" value={bdt(summary.totalLlrShortfall)} accent="rose" sub="Shortfall to equity" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Stage distribution */}
        <Card className="lg:col-span-1">
          <CardHeader title="Stage distribution" subtitle="Facility count by IFRS 9 stage" />
          <div className="p-4">
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={stageData} dataKey="count" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2}>
                  {stageData.map((_, i) => (
                    <Cell key={i} fill={stageColors[i]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: number) => `${v} facilities`} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* ECL by stage */}
        <Card className="lg:col-span-2">
          <CardHeader title="ECL by stage" subtitle="Scenario-weighted ECL (BDT)" />
          <div className="p-4">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={stageData} margin={{ left: 10, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis tickFormatter={(v) => bdt(v)} tick={{ fontSize: 11, fill: '#94a3b8' }} width={70} />
                <Tooltip formatter={(v: number) => bdtFull(v)} />
                <Bar dataKey="ecl" radius={[4, 4, 0, 0]}>
                  {stageData.map((_, i) => (
                    <Cell key={i} fill={stageColors[i]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Dual run */}
        <Card className="lg:col-span-1">
          <CardHeader title="Dual-run comparison" subtitle="ECL vs legacy vs higher-of" />
          <div className="p-4">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={dualRunData} layout="vertical" margin={{ left: 20, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                <XAxis type="number" tickFormatter={(v) => bdt(v)} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} width={110} />
                <Tooltip formatter={(v: number) => bdtFull(v)} />
                <Bar dataKey="value" fill="#147d74" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Top exposures */}
        <Card className="lg:col-span-2">
          <CardHeader title="Largest ECL contributors" subtitle="Top 8 facilities by scenario-weighted ECL" />
          <div className="overflow-x-auto">
            <table className="w-full whitespace-nowrap text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-400">
                  <th className="px-3 py-2.5 font-medium sm:px-4">Facility</th>
                  <th className="px-3 py-2.5 font-medium sm:px-4">Stage</th>
                  <th className="px-3 py-2.5 text-right font-medium sm:px-4">EAD</th>
                  <th className="px-3 py-2.5 text-right font-medium sm:px-4">ECL</th>
                  <th className="px-3 py-2.5 text-right font-medium sm:px-4">Legacy</th>
                  <th className="px-3 py-2.5 text-right font-medium sm:px-4">LLR</th>
                </tr>
              </thead>
              <tbody>
                {topByEcl.map((r) => (
                  <tr key={r.facilityId} className="border-b border-slate-50 hover:bg-slate-50/60">
                    <td className="px-3 py-2.5 font-medium text-slate-700 sm:px-4">{r.facilityId}</td>
                    <td className="px-3 py-2.5 sm:px-4"><StageBadge stage={r.staging.stage} /></td>
                    <td className="px-3 py-2.5 text-right tnum text-slate-600 sm:px-4">{bdt(r.ecl.ead)}</td>
                    <td className="px-3 py-2.5 text-right tnum font-medium text-brand-700 sm:px-4">{bdt(r.ecl.scenarioWeightedEcl)}</td>
                    <td className="px-3 py-2.5 text-right tnum text-slate-600 sm:px-4">{bdt(r.legacy.provisionAmount)}</td>
                    <td className="px-3 py-2.5 text-right tnum text-rose-600 sm:px-4">{bdt(r.reserve.llrShortfall)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
