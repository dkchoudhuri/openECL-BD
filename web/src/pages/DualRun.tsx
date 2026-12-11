// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import { useMemo } from 'react';
import { usePortfolio } from '../data/usePortfolio';
import { Card, CardHeader, Stat, StageBadge } from '../components/ui';
import { bdt, pct } from '../lib/format';

export default function DualRun() {
  const { results, summary, loading, source } = usePortfolio();

  const byClass = useMemo(() => {
    const m = new Map<string, { count: number; rate: number; legacy: number; ecl: number }>();
    for (const r of results) {
      const c = r.legacy.classification;
      const e = m.get(c) ?? { count: 0, rate: r.legacy.provisioningRate, legacy: 0, ecl: 0 };
      e.count += 1;
      e.legacy += r.legacy.provisionAmount;
      e.ecl += r.ecl.scenarioWeightedEcl;
      m.set(c, e);
    }
    return [...m.entries()].map(([classification, v]) => ({ classification, ...v }));
  }, [results]);

  const top = useMemo(
    () => [...results].sort((a, b) => b.reserve.higherOf - a.reserve.higherOf),
    [results],
  );

  if (loading) {
    return <div className="flex h-64 items-center justify-center text-sm text-slate-500">Loading…</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-sm font-semibold text-slate-700">Dual-run &amp; provisioning floor</h2>
        <p className="text-xs text-slate-500">
          BRPD-15 legacy vs IFRS 9 ECL · higher-of rule · Loan Loss Reserve shortfall · {source === 'live' ? 'live data' : 'sample data'}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="IFRS 9 ECL" value={bdt(summary.totalEcl)} accent="brand" />
        <Stat label="BRPD-15 provision" value={bdt(summary.totalLegacyProvision)} accent="slate" />
        <Stat label="Higher-of (booked)" value={bdt(summary.totalHigherOf)} accent="slate" />
        <Stat label="Loan Loss Reserve" value={bdt(summary.totalLlrShortfall)} accent="rose" sub="To non-distributable equity" />
      </div>

      <Card>
        <CardHeader title="By BRPD-15 classification" subtitle="Where the legacy floor exceeds ECL, the difference funds the LLR" />
        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-400">
                <th className="px-3 py-2.5 sm:px-4 font-medium">Classification</th>
                <th className="px-3 py-2.5 sm:px-4 text-right font-medium">Rate</th>
                <th className="px-3 py-2.5 sm:px-4 text-right font-medium">Facilities</th>
                <th className="px-3 py-2.5 sm:px-4 text-right font-medium">BRPD-15</th>
                <th className="px-3 py-2.5 sm:px-4 text-right font-medium">IFRS 9 ECL</th>
                <th className="px-3 py-2.5 sm:px-4 text-right font-medium">Higher-of</th>
              </tr>
            </thead>
            <tbody>
              {byClass.map((c) => (
                <tr key={c.classification} className="border-b border-slate-50">
                  <td className="px-3 py-2.5 sm:px-4 font-medium text-slate-700">{c.classification}</td>
                  <td className="px-3 py-2.5 sm:px-4 text-right tabular-nums text-slate-500">{pct(c.rate, 0)}</td>
                  <td className="px-3 py-2.5 sm:px-4 text-right tabular-nums text-slate-600">{c.count}</td>
                  <td className="px-3 py-2.5 sm:px-4 text-right tabular-nums text-slate-600">{bdt(c.legacy)}</td>
                  <td className="px-3 py-2.5 sm:px-4 text-right tabular-nums text-brand-700">{bdt(c.ecl)}</td>
                  <td className="px-3 py-2.5 sm:px-4 text-right tabular-nums font-medium text-slate-800">{bdt(Math.max(c.legacy, c.ecl))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader title="Facility-level dual run" subtitle="Ordered by booked (higher-of) amount" />
        <div className="max-h-[60vh] overflow-auto">
          <table className="w-full whitespace-nowrap text-sm">
            <thead className="sticky top-0 bg-white">
              <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-400">
                <th className="px-3 py-2.5 sm:px-4 font-medium">Facility</th>
                <th className="px-3 py-2.5 sm:px-4 font-medium">Stage</th>
                <th className="px-3 py-2.5 sm:px-4 font-medium">BRPD-15</th>
                <th className="px-3 py-2.5 sm:px-4 text-right font-medium">EAD</th>
                <th className="px-3 py-2.5 sm:px-4 text-right font-medium">Legacy</th>
                <th className="px-3 py-2.5 sm:px-4 text-right font-medium">ECL</th>
                <th className="px-3 py-2.5 sm:px-4 text-right font-medium">Higher-of</th>
                <th className="px-3 py-2.5 sm:px-4 text-right font-medium">LLR</th>
              </tr>
            </thead>
            <tbody>
              {top.slice(0, 150).map((r) => (
                <tr key={r.facilityId} className="border-b border-slate-50 hover:bg-slate-50/60">
                  <td className="px-3 py-2.5 sm:px-4 font-medium text-slate-700">{r.facilityId}</td>
                  <td className="px-3 py-2.5 sm:px-4"><StageBadge stage={r.staging.stage} /></td>
                  <td className="px-3 py-2.5 sm:px-4 text-xs text-slate-500">{r.legacy.classification}</td>
                  <td className="px-3 py-2.5 sm:px-4 text-right tabular-nums text-slate-600">{bdt(r.ecl.ead)}</td>
                  <td className="px-3 py-2.5 sm:px-4 text-right tabular-nums text-slate-600">{bdt(r.legacy.provisionAmount)}</td>
                  <td className="px-3 py-2.5 sm:px-4 text-right tabular-nums text-brand-700">{bdt(r.ecl.scenarioWeightedEcl)}</td>
                  <td className="px-3 py-2.5 sm:px-4 text-right tabular-nums font-medium text-slate-800">{bdt(r.reserve.higherOf)}</td>
                  <td className="px-3 py-2.5 sm:px-4 text-right tabular-nums text-rose-600">{r.reserve.llrShortfall > 0 ? bdt(r.reserve.llrShortfall) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="border-t border-slate-100 px-5 py-2 text-xs text-slate-400">
          Showing top 150 of {results.length} facilities · totals above cover the full book.
        </div>
      </Card>
    </div>
  );
}
