// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import { useMemo } from 'react';
import { weightedMultiplier } from '@ecl/core-engine';
import { usePortfolio } from '../data/usePortfolio';
import { Card, CardHeader } from '../components/ui';
import { bdtFull, pct } from '../lib/format';

function downloadCsv(filename: string, rows: (string | number)[][]) {
  const csv = rows
    .map((r) => r.map((c) => (typeof c === 'string' && c.includes(',') ? `"${c}"` : c)).join(','))
    .join('\n');
  const blob = new Blob([`# SYNTHETIC / ILLUSTRATIVE — NOT FOR REGULATORY SUBMISSION\n${csv}`], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function Disclosures() {
  const { results, summary, profile, loading } = usePortfolio();

  const sumBase = useMemo(() => results.reduce((a, r) => a + r.ecl.eclBase, 0), [results]);
  const wm = weightedMultiplier(profile);

  if (loading) {
    return <div className="flex h-64 items-center justify-center text-sm text-slate-500">Loading…</div>;
  }

  const stageRows = [1, 2, 3].map((s) => {
    const gross = summary.stageEad[s as 1 | 2 | 3];
    const ecl = summary.stageEcl[s as 1 | 2 | 3];
    return {
      stage: `Stage ${s}`,
      count: summary.stageCounts[s as 1 | 2 | 3],
      gross,
      ecl,
      coverage: gross ? ecl / gross : 0,
    };
  });

  const scenarioRows = profile.scenarios.map((sc) => ({
    name: sc.name,
    weight: sc.weight,
    multiplier: sc.pdMultiplier,
    ecl: sumBase * sc.pdMultiplier,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-sm font-semibold text-slate-700">IFRS 7 disclosures</h2>
        <p className="text-xs text-slate-500">
          Loss-allowance by stage · FLI assumptions · scenario sensitivity (FR-RPT-01)
        </p>
      </div>

      <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
        These outputs are derived from synthetic seed data and are <b>illustrative only</b>. They are
        blocked from being marked regulator-submission-ready (FR-RPT-07 / NFR-COMP-02).
      </div>

      {/* Loss allowance by stage */}
      <Card>
        <CardHeader
          title="Loss allowance by stage"
          subtitle="Gross carrying amount, ECL, and coverage"
          action={
            <button
              onClick={() =>
                downloadCsv('ifrs7_loss_allowance_by_stage.csv', [
                  ['Stage', 'Facilities', 'Gross carrying (BDT)', 'ECL (BDT)', 'Coverage %'],
                  ...stageRows.map((r) => [r.stage, r.count, Math.round(r.gross), Math.round(r.ecl), (r.coverage * 100).toFixed(2)]),
                  ['Total', summary.facilityCount, Math.round(summary.totalEad), Math.round(summary.totalEcl), (summary.coverageRatio * 100).toFixed(2)],
                ])
              }
              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-50"
            >
              Export CSV
            </button>
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-400">
                <th className="px-3 py-2.5 sm:px-4 font-medium">Stage</th>
                <th className="px-3 py-2.5 sm:px-4 text-right font-medium">Facilities</th>
                <th className="px-3 py-2.5 sm:px-4 text-right font-medium">Gross carrying</th>
                <th className="px-3 py-2.5 sm:px-4 text-right font-medium">ECL allowance</th>
                <th className="px-3 py-2.5 sm:px-4 text-right font-medium">Coverage</th>
              </tr>
            </thead>
            <tbody>
              {stageRows.map((r) => (
                <tr key={r.stage} className="border-b border-slate-50">
                  <td className="px-3 py-2.5 sm:px-4 font-medium text-slate-700">{r.stage}</td>
                  <td className="px-3 py-2.5 sm:px-4 text-right tabular-nums text-slate-600">{r.count}</td>
                  <td className="px-3 py-2.5 sm:px-4 text-right tabular-nums text-slate-600">{bdtFull(r.gross)}</td>
                  <td className="px-3 py-2.5 sm:px-4 text-right tabular-nums text-brand-700">{bdtFull(r.ecl)}</td>
                  <td className="px-3 py-2.5 sm:px-4 text-right tabular-nums text-slate-600">{pct(r.coverage)}</td>
                </tr>
              ))}
              <tr className="bg-slate-50 font-semibold">
                <td className="px-3 py-2.5 sm:px-4 text-slate-800">Total</td>
                <td className="px-3 py-2.5 sm:px-4 text-right tabular-nums text-slate-800">{summary.facilityCount}</td>
                <td className="px-3 py-2.5 sm:px-4 text-right tabular-nums text-slate-800">{bdtFull(summary.totalEad)}</td>
                <td className="px-3 py-2.5 sm:px-4 text-right tabular-nums text-slate-800">{bdtFull(summary.totalEcl)}</td>
                <td className="px-3 py-2.5 sm:px-4 text-right tabular-nums text-slate-800">{pct(summary.coverageRatio)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* FLI assumptions */}
        <Card>
          <CardHeader title="Forward-looking assumptions" subtitle={`Weighted PD multiplier ${wm.toFixed(3)}×`} />
          <div className="overflow-x-auto">
            <table className="w-full whitespace-nowrap text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-400">
                  <th className="px-3 py-2.5 sm:px-4 font-medium">Scenario</th>
                  <th className="px-3 py-2.5 sm:px-4 text-right font-medium">Weight</th>
                  <th className="px-3 py-2.5 sm:px-4 text-right font-medium">PD multiplier</th>
                </tr>
              </thead>
              <tbody>
                {scenarioRows.map((s) => (
                  <tr key={s.name} className="border-b border-slate-50">
                    <td className="px-3 py-2.5 sm:px-4 font-medium text-slate-700">{s.name}</td>
                    <td className="px-3 py-2.5 sm:px-4 text-right tabular-nums text-slate-600">{pct(s.weight, 0)}</td>
                    <td className="px-3 py-2.5 sm:px-4 text-right tabular-nums text-slate-600">{s.multiplier.toFixed(2)}×</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Scenario sensitivity */}
        <Card>
          <CardHeader
            title="Scenario sensitivity"
            subtitle="Portfolio ECL if each scenario applied in full"
            action={
              <button
                onClick={() =>
                  downloadCsv('ifrs7_scenario_sensitivity.csv', [
                    ['Scenario', 'PD multiplier', 'Portfolio ECL (BDT)'],
                    ...scenarioRows.map((s) => [s.name, s.multiplier, Math.round(s.ecl)]),
                    ['Probability-weighted', wm.toFixed(3), Math.round(summary.totalEcl)],
                  ])
                }
                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-50"
              >
                Export CSV
              </button>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full whitespace-nowrap text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-400">
                  <th className="px-3 py-2.5 sm:px-4 font-medium">Scenario</th>
                  <th className="px-3 py-2.5 sm:px-4 text-right font-medium">Portfolio ECL</th>
                  <th className="px-3 py-2.5 sm:px-4 text-right font-medium">vs weighted</th>
                </tr>
              </thead>
              <tbody>
                {scenarioRows.map((s) => (
                  <tr key={s.name} className="border-b border-slate-50">
                    <td className="px-3 py-2.5 sm:px-4 font-medium text-slate-700">{s.name}</td>
                    <td className="px-3 py-2.5 sm:px-4 text-right tabular-nums text-slate-600">{bdtFull(s.ecl)}</td>
                    <td className="px-3 py-2.5 sm:px-4 text-right tabular-nums text-slate-500">
                      {summary.totalEcl ? `${s.ecl >= summary.totalEcl ? '+' : ''}${pct(s.ecl / summary.totalEcl - 1)}` : '—'}
                    </td>
                  </tr>
                ))}
                <tr className="bg-slate-50 font-semibold">
                  <td className="px-3 py-2.5 sm:px-4 text-slate-800">Probability-weighted</td>
                  <td className="px-3 py-2.5 sm:px-4 text-right tabular-nums text-slate-800">{bdtFull(summary.totalEcl)}</td>
                  <td className="px-3 py-2.5 sm:px-4 text-right tabular-nums text-slate-500">—</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
