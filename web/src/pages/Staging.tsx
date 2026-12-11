// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import { useEffect, useMemo, useRef, useState } from 'react';
import { computeEcl, type Stage } from '@ecl/core-engine';
import { usePortfolio } from '../data/usePortfolio';
import { useReference } from '../data/useReference';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { Card, CardHeader, StageBadge } from '../components/ui';
import CalcExplain from '../components/CalcExplain';
import { bdt, bdtFull, pct } from '../lib/format';

const OVERRIDE_ROLES = ['analyst', 'model_owner', 'admin'];

export default function Staging() {
  const { snapshots, results, profile, loading, source } = usePortfolio();
  const { borrowers, facilityMeta, collateralByFacility } = useReference();
  const { role, session } = useAuth();
  const canOverride = role ? OVERRIDE_ROLES.includes(role) : false;

  const [stageFilter, setStageFilter] = useState<'all' | Stage>('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [overrides, setOverrides] = useState<Record<string, { stage: Stage; reason: string }>>({});
  const [draftStage, setDraftStage] = useState<Stage>(1);
  const [draftReason, setDraftReason] = useState('');
  const [showCalc, setShowCalc] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const calcRef = useRef<HTMLDivElement>(null);

  // On mobile the detail/override panel stacks below the (tall) facility table,
  // so selecting a row would otherwise appear to do nothing. Bring it into view.
  // On desktop (lg) the panel is already beside the table, so leave the scroll alone.
  useEffect(() => {
    if (selected && typeof window !== 'undefined' && window.innerWidth < 1024) {
      detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [selected]);

  // When the walkthrough is opened, bring it into view — it renders below the
  // detail card, so a tap would otherwise appear to do nothing on mobile.
  useEffect(() => {
    if (selected && showCalc) {
      calcRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [selected, showCalc]);

  const rows = useMemo(() => {
    return snapshots.map((s, i) => {
      const base = results[i];
      const ov = overrides[s.facilityId];
      const effectiveStage = ov?.stage ?? base.staging.stage;
      const ecl = ov ? computeEcl(s, ov.stage, profile) : base.ecl;
      return { snapshot: s, base, effectiveStage, ecl, overridden: Boolean(ov) };
    });
  }, [snapshots, results, overrides, profile]);

  const filtered = rows.filter((r) => {
    if (stageFilter !== 'all' && r.effectiveStage !== stageFilter) return false;
    if (search && !r.snapshot.facilityId.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const sel = rows.find((r) => r.snapshot.facilityId === selected) ?? null;

  async function applyOverride() {
    if (!sel) return;
    setSaving(true);
    setNotice(null);
    const before = sel.base.staging.stage;
    try {
      if (supabase && session?.user) {
        const { error } = await supabase.from('audit_log').insert({
          entity: 'facility',
          entity_id: sel.snapshot.facilityId,
          action: 'sicr_stage_override',
          actor: session.user.id,
          reason: draftReason || null,
          before: { stage: before },
          after: { stage: draftStage },
        });
        if (error) throw error;
      }
      setOverrides((o) => ({ ...o, [sel.snapshot.facilityId]: { stage: draftStage, reason: draftReason } }));
      setNotice(`Override applied & logged: ${sel.snapshot.facilityId} → Stage ${draftStage}`);
      setDraftReason('');
    } catch (e) {
      setNotice('Failed to log override: ' + (e instanceof Error ? e.message : String(e)));
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="flex h-64 items-center justify-center text-sm text-slate-500">Loading…</div>;
  }

  const stageCounts = { 1: 0, 2: 0, 3: 0 } as Record<Stage, number>;
  rows.forEach((r) => { stageCounts[r.effectiveStage] += 1; });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-700">Staging &amp; exception review</h2>
          <p className="text-xs text-slate-500">
            {filtered.length} of {rows.length} facilities · {source === 'live' ? 'live data' : 'sample data'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search facility ID…"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
          />
          <div className="flex overflow-hidden rounded-lg border border-slate-300 text-xs">
            {(['all', 1, 2, 3] as const).map((s) => (
              <button
                key={s}
                onClick={() => setStageFilter(s)}
                className={`px-3 py-1.5 ${stageFilter === s ? 'bg-brand-600 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
              >
                {s === 'all' ? `All (${rows.length})` : `S${s} (${stageCounts[s as Stage]})`}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Table */}
        <Card className={sel ? 'lg:col-span-2' : 'lg:col-span-3'}>
          <div className="max-h-[70vh] overflow-auto">
            <table className="w-full whitespace-nowrap text-sm">
              <thead className="sticky top-0 bg-white">
                <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-400">
                  <th className="px-2.5 py-2.5 sm:px-4 font-medium">Facility</th>
                  <th className="hidden px-2.5 py-2.5 sm:table-cell sm:px-4 font-medium">Segment</th>
                  <th className="px-2.5 py-2.5 sm:px-4 text-right font-medium">DPD</th>
                  <th className="hidden px-2.5 py-2.5 sm:table-cell sm:px-4 text-right font-medium">EAD</th>
                  <th className="px-2.5 py-2.5 sm:px-4 font-medium">Stage</th>
                  <th className="px-2.5 py-2.5 sm:px-4 text-right font-medium">ECL</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr
                    key={r.snapshot.facilityId}
                    onClick={() => { setSelected(r.snapshot.facilityId); setDraftStage(r.effectiveStage); }}
                    className={`cursor-pointer border-b border-slate-50 hover:bg-slate-50/60 ${selected === r.snapshot.facilityId ? 'bg-brand-50/50' : ''}`}
                  >
                    <td className="px-2.5 py-2.5 sm:px-4 font-medium text-slate-700">
                      {r.snapshot.facilityId}
                      {r.overridden && <span className="ml-1.5 rounded bg-amber-100 px-1 text-[10px] text-amber-700">override</span>}
                    </td>
                    <td className="hidden px-2.5 py-2.5 sm:table-cell sm:px-4 text-slate-600">{r.snapshot.segment}</td>
                    <td className="px-2.5 py-2.5 sm:px-4 text-right tabular-nums text-slate-600">{r.snapshot.dpd}</td>
                    <td className="hidden px-2.5 py-2.5 sm:table-cell sm:px-4 text-right tabular-nums text-slate-600">{bdt(r.snapshot.ead)}</td>
                    <td className="px-2.5 py-2.5 sm:px-4"><StageBadge stage={r.effectiveStage} /></td>
                    <td className="px-2.5 py-2.5 sm:px-4 text-right tabular-nums font-medium text-brand-700">{bdt(r.ecl.scenarioWeightedEcl)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Detail / override */}
        {sel && (
          <div ref={detailRef} className="scroll-mt-4 lg:col-span-1">
          <Card>
            <CardHeader
              title={sel.snapshot.facilityId}
              subtitle={`${sel.snapshot.segment} · ${sel.snapshot.collateralType}`}
              action={
                <span className="flex items-center gap-2">
                  <button onClick={() => setShowCalc((v) => !v)} className="text-xs font-medium text-brand-700 hover:underline">
                    {showCalc ? 'Hide calc' : 'Show full calc'}
                  </button>
                  <button onClick={() => { setSelected(null); setShowCalc(false); }} className="text-xs text-slate-400 hover:text-slate-600">Close</button>
                </span>
              }
            />
            <div className="space-y-4 p-5 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <Mini label="EAD" value={bdtFull(sel.snapshot.ead)} />
                <Mini label="DPD" value={String(sel.snapshot.dpd)} />
                <Mini label="Stage" value={`Stage ${sel.effectiveStage} (${sel.ecl.horizon})`} />
                <Mini label="ECL" value={bdtFull(sel.ecl.scenarioWeightedEcl)} />
              </div>

              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">SICR / staging drivers</p>
                <ul className="space-y-1">
                  {sel.base.staging.triggers.map((t, i) => (
                    <li key={i} className="rounded-md bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600">{t}</li>
                  ))}
                </ul>
              </div>

              <div>
                <div className="mb-1 flex items-center gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">ECL components</p>
                  <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${sel.ecl.pdSource === 'model' ? 'bg-brand-50 text-brand-700' : 'bg-slate-100 text-slate-500'}`}>
                    PD: {sel.ecl.pdSource === 'model' ? 'model (logistic)' : 'lookup'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs text-slate-600">
                  <span>PD ({sel.ecl.horizon}): <b className="text-slate-800">{pct(sel.ecl.pd)}</b></span>
                  {sel.ecl.pdSource === 'model' && <span>12m PD: <b className="text-slate-800">{pct(sel.ecl.pd12 ?? 0)}</b></span>}
                  <span>LGD: <b className="text-slate-800">{pct(sel.ecl.lgd)}</b></span>
                  <span>Base ECL: <b className="text-slate-800">{bdt(sel.ecl.eclBase)}</b></span>
                  <span>FLI ({sel.ecl.fliMethod === 'vasicek' ? 'Vasicek' : 'mult.'}): <b className="text-slate-800">{sel.ecl.weightedMultiplier.toFixed(3)}×</b></span>
                </div>
              </div>

              {/* Borrower & facility drill-in */}
              {(() => {
                const meta = facilityMeta[sel.snapshot.facilityId];
                const borrower = meta?.borrower_id ? borrowers[meta.borrower_id] : undefined;
                const coll = collateralByFacility[sel.snapshot.facilityId] ?? [];
                return (
                  <>
                    {(meta || borrower) && (
                      <div className="border-t border-slate-100 pt-4">
                        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Borrower &amp; facility</p>
                        <div className="grid grid-cols-2 gap-2 text-xs text-slate-600">
                          {borrower?.borrower_name && <span className="col-span-2">Borrower: <b className="text-slate-800">{borrower.borrower_name}</b></span>}
                          {borrower?.sector && <span>Sector: <b className="text-slate-800">{borrower.sector}</b></span>}
                          {(borrower?.internal_rating || borrower?.external_rating) && (
                            <span>Rating: <b className="text-slate-800">{borrower?.internal_rating ?? '—'}{borrower?.external_rating ? ` / ${borrower.external_rating}` : ''}</b></span>
                          )}
                          {borrower?.related_party_flag != null && <span>Related-party: <b className="text-slate-800">{borrower.related_party_flag ? 'Yes' : 'No'}</b></span>}
                          {meta?.product_type && <span>Product: <b className="text-slate-800">{meta.product_type}</b></span>}
                          {meta?.limit_bdt != null && <span>Limit: <b className="text-slate-800">{bdt(meta.limit_bdt)}</b></span>}
                          {meta?.interest_rate_pct != null && <span>Rate: <b className="text-slate-800">{meta.interest_rate_pct}%</b></span>}
                          {meta?.origination_date && <span>Originated: <b className="text-slate-800">{meta.origination_date}</b></span>}
                        </div>
                      </div>
                    )}
                    {coll.length > 0 && (
                      <div className="border-t border-slate-100 pt-4">
                        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Collateral ({coll.length})</p>
                        <div className="space-y-1.5">
                          {coll.map((c) => (
                            <div key={c.collateral_id} className="rounded-md bg-slate-50 px-2.5 py-1.5 text-xs">
                              <div className="flex justify-between">
                                <span className="font-medium text-slate-700">{c.type ?? 'Collateral'}</span>
                                <span className="tabular-nums text-slate-600">{c.valuation_amount_bdt != null ? bdt(c.valuation_amount_bdt) : '—'}</span>
                              </div>
                              <div className="mt-0.5 flex justify-between text-slate-400">
                                <span>Haircut {c.haircut_pct != null ? pct(c.haircut_pct, 0) : '—'}</span>
                                <span>Adj. value {c.adjusted_value_bdt != null ? bdt(c.adjusted_value_bdt) : '—'}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}

              {/* Override */}
              <div className="border-t border-slate-100 pt-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Override stage (UC-02)</p>
                {canOverride ? (
                  <>
                    <div className="flex gap-2">
                      {([1, 2, 3] as Stage[]).map((s) => (
                        <button
                          key={s}
                          onClick={() => setDraftStage(s)}
                          className={`flex-1 rounded-lg border px-2 py-1.5 text-xs ${draftStage === s ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-600'}`}
                        >
                          Stage {s}
                        </button>
                      ))}
                    </div>
                    <textarea
                      value={draftReason}
                      onChange={(e) => setDraftReason(e.target.value)}
                      placeholder="Rationale (logged to the immutable audit trail)…"
                      rows={2}
                      className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                    />
                    <button
                      onClick={applyOverride}
                      disabled={saving || draftStage === sel.base.staging.stage}
                      className="mt-2 w-full rounded-lg bg-brand-600 py-2 text-xs font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
                    >
                      {saving ? 'Logging…' : 'Apply override & log'}
                    </button>
                  </>
                ) : (
                  <p className="rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-500">
                    Your role ({role ?? 'none'}) is read-only for staging overrides.
                  </p>
                )}
                {notice && <p className="mt-2 text-xs text-slate-600">{notice}</p>}
              </div>
            </div>
          </Card>
          </div>
        )}
      </div>

      {sel && showCalc && (
        <div ref={calcRef} className="scroll-mt-4">
          <CalcExplain facility={sel.snapshot} stage={sel.effectiveStage} profile={profile} />
        </div>
      )}
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-slate-50 px-3 py-2">
      <p className="text-[10px] uppercase tracking-wide text-slate-400">{label}</p>
      <p className="text-sm font-medium tabular-nums text-slate-800">{value}</p>
    </div>
  );
}
