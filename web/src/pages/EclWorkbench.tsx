// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import { useMemo, useState } from 'react';
import {
  runFacility,
  summarizePortfolio,
  weightedMultiplier,
  scenarioWeightsValid,
  type CountryProfile,
} from '@ecl/core-engine';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
} from 'recharts';
import { usePortfolio } from '../data/usePortfolio';
import { Card, CardHeader, Stat } from '../components/ui';
import { bdt, bdtFull, pct } from '../lib/format';

function clone(p: CountryProfile): CountryProfile {
  return structuredClone(p);
}

/** Compact labelled number input rendered as a slider + value. */
function Field({
  label, value, min, max, step, suffix, onChange,
}: {
  label: string; value: number; min: number; max: number; step: number; suffix?: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-600">{label}</span>
        <span className="font-medium tabular-nums text-slate-800">
          {value.toFixed(suffix === '×' ? 2 : 1)}{suffix ?? ''}
        </span>
      </div>
      <input
        type="range"
        min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 w-full accent-brand-600"
      />
    </label>
  );
}

export default function EclWorkbench() {
  const { snapshots, profile, loading, source } = usePortfolio();
  const [edited, setEdited] = useState<CountryProfile | null>(null);

  const active = edited ?? profile;

  const baseline = useMemo(
    () => summarizePortfolio(snapshots.map((s) => runFacility(s, profile))),
    [snapshots, profile],
  );
  const adjusted = useMemo(
    () => summarizePortfolio(snapshots.map((s) => runFacility(s, active))),
    [snapshots, active],
  );

  if (loading) {
    return <div className="flex h-64 items-center justify-center text-sm text-slate-500">Loading…</div>;
  }

  function update(mut: (p: CountryProfile) => void) {
    const next = clone(active);
    mut(next);
    setEdited(next);
  }

  const wm = weightedMultiplier(active);
  const weightsOk = scenarioWeightsValid(active);
  const eclDelta = adjusted.totalEcl - baseline.totalEcl;
  const vasicek = active.assetCorrelation != null && active.scenarios.some((s) => s.z != null);
  const modelPd = Boolean(active.pdModel);
  const adjBase = snapshots.reduce((a, s) => a + runFacility(s, active).ecl.eclBase, 0);
  const effMult = adjBase > 0 ? adjusted.totalEcl / adjBase : wm;

  const stageCompare = [1, 2, 3].map((s) => ({
    name: `Stage ${s}`,
    Baseline: baseline.stageEcl[s as 1 | 2 | 3],
    Adjusted: adjusted.stageEcl[s as 1 | 2 | 3],
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-slate-700">ECL what-if workbench</h2>
          <p className="text-xs text-slate-500">
            Adjust assumptions and the portfolio ECL recomputes live · {source === 'live' ? 'live data' : 'sample data'} · {snapshots.length} facilities
          </p>
        </div>
        <button
          onClick={() => setEdited(null)}
          disabled={!edited}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
        >
          Reset to baseline
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Baseline ECL" value={bdt(baseline.totalEcl)} sub={`Coverage ${pct(baseline.coverageRatio)}`} />
        <Stat label="Adjusted ECL" value={bdt(adjusted.totalEcl)} accent="brand" sub={`Coverage ${pct(adjusted.coverageRatio)}`} />
        <Stat
          label="Δ vs baseline"
          value={`${eclDelta >= 0 ? '+' : ''}${bdt(eclDelta)}`}
          accent={eclDelta > 0 ? 'rose' : 'brand'}
          sub={baseline.totalEcl ? `${eclDelta >= 0 ? '+' : ''}${pct(eclDelta / baseline.totalEcl)}` : '—'}
        />
        <Stat
          label={vasicek ? 'FLI uplift (Vasicek)' : 'FLI weighted multiplier'}
          value={`${(vasicek ? effMult : wm).toFixed(3)}×`}
          accent={!vasicek && !weightsOk ? 'rose' : 'slate'}
          sub={vasicek ? `ASRF · ρ = ${active.assetCorrelation}` : weightsOk ? 'weights valid' : 'weights ≠ 1'}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Scenarios */}
        <Card>
          <CardHeader
            title="Forward-looking scenarios (FR-FLI)"
            subtitle={vasicek ? 'Vasicek single-factor: weights & systematic factor z' : 'Probability weights & PD multipliers'}
          />
          <div className="space-y-4 p-5">
            {vasicek && (
              <div className="rounded-lg bg-brand-50/60 p-3">
                <Field
                  label="Asset correlation ρ" value={active.assetCorrelation ?? 0.15} min={0.03} max={0.35} step={0.01}
                  onChange={(v) => update((p) => { p.assetCorrelation = v; })}
                />
              </div>
            )}
            {active.scenarios.map((sc, i) => (
              <div key={sc.name} className="grid grid-cols-2 gap-4 rounded-lg bg-slate-50 p-3">
                <p className="col-span-2 text-xs font-semibold text-slate-700">{sc.name}</p>
                <Field
                  label="Weight" value={sc.weight} min={0} max={1} step={0.05}
                  onChange={(v) => update((p) => { p.scenarios[i].weight = v; })}
                />
                {vasicek ? (
                  <Field
                    label="Systematic factor z" value={sc.z ?? 0} min={-3} max={3} step={0.1}
                    onChange={(v) => update((p) => { p.scenarios[i].z = v; })}
                  />
                ) : (
                  <Field
                    label="PD multiplier" value={sc.pdMultiplier} min={0.3} max={3} step={0.05} suffix="×"
                    onChange={(v) => update((p) => { p.scenarios[i].pdMultiplier = v; })}
                  />
                )}
              </div>
            ))}
            {!weightsOk && (
              <p className="rounded-md bg-rose-50 px-3 py-2 text-xs text-rose-700">
                Scenario weights must sum to 1 and meet the minimum count ({active.minScenarios}).
              </p>
            )}
          </div>
        </Card>

        {/* Stage ECL comparison */}
        <Card>
          <CardHeader title="ECL by stage — baseline vs adjusted" subtitle="Scenario-weighted ECL (BDT)" />
          <div className="p-4">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={stageCompare} margin={{ left: 10, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis tickFormatter={(v) => bdt(v)} tick={{ fontSize: 11, fill: '#94a3b8' }} width={70} />
                <Tooltip formatter={(v: number) => bdtFull(v)} />
                <Legend />
                <Bar dataKey="Baseline" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Adjusted" fill="#147d74" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* PD by segment */}
        <Card>
          <CardHeader
            title="Probability of Default"
            subtitle={modelPd ? 'Model-driven (logistic scorecard)' : '12-month (Stage 1) & lifetime (Stage 2)'}
          />
          {modelPd ? (
            <div className="space-y-2 p-5 text-sm text-slate-600">
              <p className="rounded-md bg-brand-50 px-3 py-2 text-xs text-brand-800">
                PD is produced by the fitted logistic scorecard <b>{active.pdModel?.modelId} {active.pdModel?.version}</b> at obligor level (drivers: DPD, exposure, segment), then conditioned per scenario via the Vasicek single-factor model
                {active.macroSatellite ? ', with the scenario systematic factor z estimated by a macro satellite (GDP / inflation / unemployment)' : ''}. Segment lookups are not used in this mode.
              </p>
              <p className="text-xs text-slate-500">
                Stage 2: {active.lifetimeTermStructure ? `${active.lifetimeHorizonYears ?? 1}-yr discounted lifetime term structure (EIR)` : `${active.lifetimeHorizonYears ?? 1}-yr constant-hazard lifetime PD`}
                {active.ccf != null ? ` · EAD = drawn + ${Math.round(active.ccf * 100)}% CCF × undrawn` : ''}.
              </p>
            </div>
          ) : (
            <div className="space-y-4 p-5">
              {active.pdParams.map((pd, i) => (
                <div key={pd.segment} className="grid grid-cols-2 gap-4 rounded-lg bg-slate-50 p-3">
                  <p className="col-span-2 text-xs font-semibold text-slate-700">{pd.segment}</p>
                  <Field
                    label="Stage 1 PD" value={pd.stage1 * 100} min={0} max={30} step={0.1} suffix="%"
                    onChange={(v) => update((p) => { p.pdParams[i].stage1 = v / 100; })}
                  />
                  <Field
                    label="Stage 2 PD" value={pd.stage2 * 100} min={0} max={60} step={0.1} suffix="%"
                    onChange={(v) => update((p) => { p.pdParams[i].stage2 = v / 100; })}
                  />
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* LGD by collateral */}
        <Card>
          <CardHeader title="Loss Given Default by collateral" subtitle="Applied per facility's collateral type" />
          <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2">
            {active.lgdParams.map((lg, i) => (
              <div key={lg.collateralType} className="rounded-lg bg-slate-50 p-3">
                <Field
                  label={lg.collateralType} value={lg.lgd * 100} min={0} max={100} step={1} suffix="%"
                  onChange={(v) => update((p) => { p.lgdParams[i].lgd = v / 100; })}
                />
              </div>
            ))}
          </div>
        </Card>
      </div>

      <p className="text-xs text-slate-400">
        Adjustments are local to this what-if session and never alter the saved country profile — committing a change is a governed action (Phase 2/3).
      </p>
    </div>
  );
}
