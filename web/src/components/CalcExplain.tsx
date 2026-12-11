// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import { explainEcl, type CountryProfile, type FacilitySnapshot, type Stage } from '@ecl/core-engine';
import { Card, CardHeader } from './ui';
import { bdtFull } from '../lib/format';

const p4 = (x: number) => `${(x * 100).toFixed(3)}%`;
const n4 = (x: number) => x.toFixed(4);

function Row({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-slate-50 py-1">
      <span className="text-xs text-slate-500">{k}</span>
      <span className={`text-xs font-medium text-slate-800 ${mono ? 'tabular-nums' : ''}`}>{v}</span>
    </div>
  );
}
function SubHead({ n, t }: { n: number; t: string }) {
  return (
    <div className="mb-2 mt-1 flex items-center gap-2">
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-[10px] font-bold text-white">{n}</span>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">{t}</p>
    </div>
  );
}

const esc = (v: unknown) => { const s = String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

/** On-demand, fully transparent ECL derivation for one facility under the active profile. */
export default function CalcExplain({ facility, stage, profile }: { facility: FacilitySnapshot; stage: Stage; profile: CountryProfile }) {
  const e = explainEcl(facility, stage, profile);
  const termStructure = Boolean(e.lifetime);

  function exportCsv() {
    const rows: (string | number)[][] = [['Section', 'Item', 'Value']];
    rows.push(['Facility', 'ID', e.facilityId], ['Facility', 'Stage', e.stage], ['Facility', 'Horizon', e.horizon],
      ['Facility', 'PD source', e.pdSource], ['Facility', 'LGD source', e.lgdSource], ['Facility', 'FLI method', e.fliMethod]);
    rows.push(['EAD', 'Drawn balance', Math.round(e.ead.drawn)]);
    if (e.ead.limit != null) rows.push(['EAD', 'Sanctioned limit', Math.round(e.ead.limit)]);
    if (e.ead.undrawn != null) rows.push(['EAD', 'Undrawn', Math.round(e.ead.undrawn)]);
    if (e.ead.ccfSource === 'model' && e.ead.ccfTerms) {
      rows.push(['EAD', 'CCF model intercept', n4(e.ead.ccfIntercept ?? 0)]);
      e.ead.ccfTerms.forEach((t) => rows.push(['EAD', `CCF term ${t.name} (x=${n4(t.x)}, beta=${n4(t.beta)})`, n4(t.contribution)]));
    }
    if (e.ead.ccf != null) rows.push(['EAD', `CCF (${e.ead.ccfSource})`, e.ead.ccf]);
    rows.push(['EAD', 'EAD', Math.round(e.ead.value)]);
    if (e.pd.terms) {
      rows.push(['PD', 'Intercept', n4(e.pd.intercept ?? 0)]);
      e.pd.terms.forEach((t) => rows.push(['PD', `term ${t.name} (x=${n4(t.x)}, beta=${n4(t.beta)})`, n4(t.contribution)]));
      rows.push(['PD', 'Linear predictor', n4(e.pd.linearPredictor ?? 0)]);
    }
    rows.push(['PD', '12-month PD', p4(e.pd.pd12)]);
    if (e.pd.lifetimePd != null) rows.push(['PD', `Lifetime PD (${e.pd.lifetimeHorizonYears}y)`, p4(e.pd.lifetimePd)]);
    rows.push(['PD', 'Applied PD', p4(e.pd.applied)]);
    if (e.lgdModel) {
      rows.push(['LGD', 'P(loss)', p4(e.lgdModel.ploss)], ['LGD', `Severity (downturn ×${e.lgdModel.downturnFactor ?? 1})`, p4(e.lgdModel.severity)]);
    }
    rows.push(['LGD', 'LGD', p4(e.lgd)]);
    if (e.fli.rho != null) rows.push(['FLI', 'Asset correlation rho', e.fli.rho]);
    e.fli.scenarios.forEach((s) => {
      rows.push(['FLI', `${s.name} weight`, s.weight], ['FLI', `${s.name} ${e.fli.rho != null ? 'z' : 'PD multiplier'}`, e.fli.rho != null ? (s.z ?? 0) : (s.pdMultiplier ?? 1)], ['FLI', `${s.name} conditioned PD`, p4(s.conditionedPd)]);
      if (s.lifetimeEcl != null) rows.push(['FLI', `${s.name} lifetime ECL`, Math.round(s.lifetimeEcl)]);
    });
    if (e.fli.weightedConditionedPd != null) rows.push(['FLI', 'Weighted conditioned PD', p4(e.fli.weightedConditionedPd)]);
    if (e.lifetime) rows.push(['Lifetime', 'EIR', e.lifetime.eir], ['Lifetime', 'Horizon (yrs)', e.lifetime.horizonYears]);
    rows.push(['Result', 'Base ECL', Math.round(e.eclBase)], ['Result', 'IFRS 9 ECL', Math.round(e.ecl)],
      ['Result', `BRPD-15 (${e.legacyClassification})`, Math.round(e.legacyProvision)],
      ['Result', 'Higher-of', Math.round(e.higherOf)], ['Result', 'LLR shortfall', Math.round(e.llrShortfall)]);
    const csv = '# SYNTHETIC / ILLUSTRATIVE - NOT FOR REGULATORY SUBMISSION\n' + rows.map((r) => r.map(esc).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `ECL_calculation_${e.facilityId}.csv`; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Card>
      <CardHeader
        title={`Calculation walkthrough — ${e.facilityId}`}
        subtitle="Every input and intermediate value behind the booked ECL — computed by the engine"
        action={
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">PD: {e.pdSource}</span>
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">LGD: {e.lgdSource}</span>
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">FLI: {e.fliMethod}</span>
            <button onClick={exportCsv} className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50">
              Export CSV
            </button>
          </span>
        }
      />
      <div className="grid grid-cols-1 gap-x-8 gap-y-4 p-5 lg:grid-cols-2">
        {/* EAD */}
        <div>
          <SubHead n={1} t="Exposure at default (EAD)" />
          <Row k="Drawn balance" v={bdtFull(e.ead.drawn)} mono />
          {e.ead.limit != null && <Row k="Sanctioned limit" v={bdtFull(e.ead.limit)} mono />}
          {e.ead.undrawn != null && <Row k="Undrawn" v={bdtFull(e.ead.undrawn)} mono />}
          {e.ead.ccfSource === 'model' && e.ead.ccfTerms ? (
            <div className="mt-1">
              <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">CCF · fitted model σ(Σβ·x)</p>
              <table className="w-full text-[11px]">
                <tbody>
                  <tr className="border-t border-slate-50"><td className="py-0.5 text-slate-600">intercept</td><td className="py-0.5 text-right tabular-nums">{n4(e.ead.ccfIntercept ?? 0)}</td></tr>
                  {e.ead.ccfTerms.map((t) => (
                    <tr key={t.name} className="border-t border-slate-50"><td className="py-0.5 text-slate-600">{t.name} <span className="text-slate-400">(x={n4(t.x)})</span></td><td className="py-0.5 text-right tabular-nums">{n4(t.contribution)}</td></tr>
                  ))}
                </tbody>
              </table>
              <Row k="CCF = σ(Σ)" v={`${(e.ead.ccf! * 100).toFixed(1)}%`} mono />
            </div>
          ) : e.ead.ccf != null ? (
            <Row k="Credit conversion factor (CCF)" v={`${Math.round(e.ead.ccf * 100)}%`} mono />
          ) : null}
          <Row k="EAD" v={bdtFull(e.ead.value)} mono />
          {e.ead.ccf != null && <p className="mt-1 text-[10px] text-slate-400">EAD = drawn + CCF × undrawn</p>}
        </div>

        {/* PD */}
        <div>
          <SubHead n={2} t="Probability of default (PD)" />
          {e.pd.terms ? (
            <>
              <table className="w-full text-[11px]">
                <thead><tr className="text-left text-slate-400"><th className="py-0.5 font-medium">Driver</th><th className="py-0.5 text-right font-medium">value</th><th className="py-0.5 text-right font-medium">β</th><th className="py-0.5 text-right font-medium">β·x</th></tr></thead>
                <tbody>
                  <tr className="border-t border-slate-50"><td className="py-0.5 text-slate-600">intercept</td><td /><td className="py-0.5 text-right tabular-nums">{n4(e.pd.intercept ?? 0)}</td><td className="py-0.5 text-right tabular-nums">{n4(e.pd.intercept ?? 0)}</td></tr>
                  {e.pd.terms.map((t) => (
                    <tr key={t.name} className="border-t border-slate-50">
                      <td className="py-0.5 text-slate-600">{t.name}</td>
                      <td className="py-0.5 text-right tabular-nums text-slate-500">{n4(t.x)}</td>
                      <td className="py-0.5 text-right tabular-nums">{n4(t.beta)}</td>
                      <td className="py-0.5 text-right tabular-nums">{n4(t.contribution)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Row k="Linear predictor (Σ)" v={n4(e.pd.linearPredictor ?? 0)} mono />
              <Row k="12-month PD = 1/(1+e^−Σ)" v={p4(e.pd.pd12)} mono />
            </>
          ) : (
            <Row k="12-month PD (lookup)" v={p4(e.pd.pd12)} mono />
          )}
          {stage === 2 && e.pd.lifetimePd != null && (
            <Row k={`Lifetime PD (${e.pd.lifetimeHorizonYears}-yr)`} v={p4(e.pd.lifetimePd)} mono />
          )}
          {stage === 3 && <Row k="PD (credit-impaired)" v="100.000%" mono />}
          {e.lgdModel ? (
            <div className="mt-2">
              <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">LGD · two-stage model</p>
              <Row k="P(loss) = σ(Σβ·x)" v={p4(e.lgdModel.ploss)} mono />
              <Row k={`Severity × downturn ${e.lgdModel.downturnFactor ?? 1}`} v={p4(e.lgdModel.severity)} mono />
              <Row k="LGD = P(loss) × severity" v={p4(e.lgd)} mono />
            </div>
          ) : (
            <Row k="LGD (by collateral)" v={p4(e.lgd)} mono />
          )}
        </div>

        {/* FLI */}
        <div className="lg:col-span-2">
          <SubHead n={3} t={`Forward-looking conditioning${e.fli.rho != null ? ` — Vasicek (ρ = ${e.fli.rho})` : ''}`} />
          <table className="w-full text-[11px]">
            <thead>
              <tr className="text-left text-slate-400">
                <th className="py-0.5 font-medium">Scenario</th>
                <th className="py-0.5 text-right font-medium">weight</th>
                <th className="py-0.5 text-right font-medium">{e.fli.rho != null ? 'z' : 'PD ×'}</th>
                <th className="py-0.5 text-right font-medium">conditioned PD</th>
                {termStructure && <th className="py-0.5 text-right font-medium">lifetime ECL</th>}
              </tr>
            </thead>
            <tbody>
              {e.fli.scenarios.map((s) => (
                <tr key={s.name} className="border-t border-slate-50">
                  <td className="py-0.5 text-slate-600">{s.name}</td>
                  <td className="py-0.5 text-right tabular-nums">{(s.weight * 100).toFixed(0)}%</td>
                  <td className="py-0.5 text-right tabular-nums">{e.fli.rho != null ? (s.z ?? 0).toFixed(2) : `${(s.pdMultiplier ?? 1).toFixed(2)}×`}</td>
                  <td className="py-0.5 text-right tabular-nums text-brand-700">{p4(s.conditionedPd)}</td>
                  {termStructure && <td className="py-0.5 text-right tabular-nums">{s.lifetimeEcl != null ? bdtFull(s.lifetimeEcl) : '—'}</td>}
                </tr>
              ))}
            </tbody>
          </table>
          {e.fli.weightedConditionedPd != null && <Row k="Probability-weighted conditioned PD" v={p4(e.fli.weightedConditionedPd)} mono />}
          {e.lifetime && <p className="mt-1 text-[10px] text-slate-400">Discounted {e.lifetime.horizonYears}-yr term structure at EIR {Math.round(e.lifetime.eir * 1000) / 10}%.</p>}
        </div>

        {/* Result */}
        <div className="lg:col-span-2 rounded-lg bg-slate-50 p-3">
          <SubHead n={4} t="Result" />
          <div className="grid grid-cols-2 gap-x-8 lg:grid-cols-4">
            <Row k="Base ECL (unconditioned)" v={bdtFull(e.eclBase)} mono />
            <Row k="IFRS 9 ECL (booked input)" v={bdtFull(e.ecl)} mono />
            <Row k={`BRPD-15 (${e.legacyClassification})`} v={bdtFull(e.legacyProvision)} mono />
            <Row k="Higher-of" v={bdtFull(e.higherOf)} mono />
            <Row k="Loan Loss Reserve shortfall" v={bdtFull(e.llrShortfall)} mono />
          </div>
        </div>
      </div>
      {e.notes.length > 0 && (
        <div className="border-t border-slate-100 px-5 py-3">
          {e.notes.map((nt, i) => <p key={i} className="text-[10px] leading-relaxed text-slate-400">• {nt}</p>)}
        </div>
      )}
    </Card>
  );
}
