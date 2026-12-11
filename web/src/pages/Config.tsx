// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import { useEffect, useMemo, useState } from 'react';
import type { CountryProfile } from '@ecl/core-engine';
import { useTable } from '../data/useTable';
import { useAuth } from '../lib/auth';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { Card, CardHeader } from '../components/ui';
import { pct } from '../lib/format';

const EDIT_ROLES = ['admin', 'model_owner'];

interface ProfileRow {
  id: string;
  country_code: string;
  country_name: string;
  version: string;
  parameters: CountryProfile;
  effective_date: string | null;
  approver: string | null;
  is_active: boolean;
  created_at: string;
}

function Num({ label, value, step = 1, suffix, onChange }: {
  label: string; value: number; step?: number; suffix?: string; onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <span className="text-xs text-slate-600">{label}</span>
      <div className="mt-1 flex items-center rounded-lg border border-slate-300 focus-within:border-brand-500">
        <input
          type="number" value={value} step={step}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-full rounded-lg px-2.5 py-1.5 text-sm tabular-nums focus:outline-none"
        />
        {suffix && <span className="px-2 text-xs text-slate-400">{suffix}</span>}
      </div>
    </label>
  );
}

export default function Config() {
  const { role } = useAuth();
  const canEdit = role ? EDIT_ROLES.includes(role) : false;
  const { rows, loading, refetch } = useTable<ProfileRow>('country_profiles', '*', {
    column: 'created_at', ascending: true,
  });

  const [selId, setSelId] = useState<string | null>(null);
  const selected = useMemo(() => rows.find((r) => r.id === selId) ?? rows.find((r) => r.is_active) ?? rows[0], [rows, selId]);
  const [draft, setDraft] = useState<CountryProfile | null>(null);
  const [meta, setMeta] = useState({ version: '', approver: '' });
  const [onboard, setOnboard] = useState({ code: '', name: '', version: 'v1.0' });
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (selected) {
      setDraft(structuredClone(selected.parameters));
      setMeta({ version: '', approver: '' });
    }
  }, [selected?.id]);

  if (loading) {
    return <div className="flex h-64 items-center justify-center text-sm text-slate-500">Loading…</div>;
  }
  if (!selected) {
    return (
      <Card className="mx-auto max-w-xl px-8 py-10 text-center">
        <h2 className="text-base font-semibold text-slate-800">No country profiles available</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
          {isSupabaseConfigured
            ? 'The country_profiles table returned no rows. Seed the database (npm run db:seed) or check your access.'
            : 'This deployment is running in demo mode without a Supabase connection. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in the hosting environment and redeploy to manage country profiles.'}
        </p>
      </Card>
    );
  }
  if (!draft) {
    return <div className="flex h-64 items-center justify-center text-sm text-slate-500">Loading…</div>;
  }

  function edit(mut: (p: CountryProfile) => void) {
    setDraft((d) => {
      const next = structuredClone(d!);
      mut(next);
      return next;
    });
  }

  async function saveNewVersion() {
    if (!supabase || !draft || !meta.version) return;
    setNotice(null);
    const { error } = await supabase.from('country_profiles').insert({
      country_code: selected.country_code,
      country_name: selected.country_name,
      version: meta.version,
      parameters: { ...draft, profileVersion: meta.version },
      effective_date: new Date().toISOString().slice(0, 10),
      approver: meta.approver || null,
      is_active: false,
    });
    setNotice(error ? 'Failed: ' + error.message : `Saved version ${meta.version} (inactive — activate to apply).`);
    if (!error) refetch();
  }

  async function activate(p: ProfileRow) {
    if (!supabase) return;
    await supabase.from('country_profiles').update({ is_active: false }).eq('country_code', p.country_code);
    const { error } = await supabase.from('country_profiles').update({ is_active: true }).eq('id', p.id);
    setNotice(error ? 'Failed: ' + error.message : `Activated ${p.country_code} ${p.version}. Reload to recompute the portfolio.`);
    if (!error) refetch();
  }

  async function onboardCountry() {
    if (!supabase || !draft || !onboard.code || !onboard.name) return;
    const { error } = await supabase.from('country_profiles').insert({
      country_code: onboard.code.toUpperCase(),
      country_name: onboard.name,
      version: onboard.version,
      // Clone the current profile shape as a starting template (FR-CFG-02).
      parameters: { ...draft, countryCode: onboard.code.toUpperCase(), countryName: onboard.name, profileVersion: onboard.version },
      effective_date: new Date().toISOString().slice(0, 10),
      is_active: false,
    });
    setNotice(error ? 'Failed: ' + error.message : `Onboarded ${onboard.name} from the same schema — no engine change (UC-04).`);
    if (!error) { setOnboard({ code: '', name: '', version: 'v1.0' }); refetch(); }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-700">Country configuration</h2>
          <p className="text-xs text-slate-500">
            Every jurisdiction rule is versioned config, never engine code (FR-CFG-01) · onboard a country by adding a profile (UC-04)
          </p>
        </div>
        <select
          value={selected.id}
          onChange={(e) => setSelId(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-brand-500 focus:outline-none"
        >
          {rows.map((r) => (
            <option key={r.id} value={r.id}>
              {r.country_code} · {r.version}{r.is_active ? ' (active)' : ''}
            </option>
          ))}
        </select>
      </div>

      {notice && <p className="rounded-md bg-slate-100 px-3 py-2 text-xs text-slate-600">{notice}</p>}

      {/* Header / activation */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div>
            <p className="text-sm font-semibold text-slate-800">
              {selected.country_name} <span className="text-slate-400">({selected.country_code})</span> · {selected.version}
            </p>
            <p className="text-xs text-slate-500">
              Effective {selected.effective_date ?? '—'} · approver {selected.approver ?? '—'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className={`rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${selected.is_active ? 'bg-brand-50 text-brand-700 ring-brand-200' : 'bg-slate-100 text-slate-600 ring-slate-200'}`}>
              {selected.is_active ? 'Active' : 'Inactive'}
            </span>
            {canEdit && !selected.is_active && (
              <button onClick={() => activate(selected)} className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700">
                Activate
              </button>
            )}
          </div>
        </div>
      </Card>

      {!canEdit && (
        <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Your role ({role ?? 'none'}) can view but not edit profiles. Editing is restricted to model owners and admins.
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Thresholds */}
        <Card>
          <CardHeader title="Default & SICR thresholds" subtitle="FR-DEF-01 / FR-STG-03 / FR-STG-06" />
          <div className="grid grid-cols-2 gap-3 p-5">
            <Num label="Default backstop (DPD)" value={draft.defaultDpd} onChange={(v) => edit((p) => { p.defaultDpd = v; })} />
            <Num label="SICR backstop (DPD)" value={draft.sicrDpd} onChange={(v) => edit((p) => { p.sicrDpd = v; })} />
            <Num label="Upgrade clean days (std)" value={draft.upgradeCleanDaysStandard} onChange={(v) => edit((p) => { p.upgradeCleanDaysStandard = v; })} />
            <Num label="Upgrade clean days (forborne)" value={draft.upgradeCleanDaysForborne} onChange={(v) => edit((p) => { p.upgradeCleanDaysForborne = v; })} />
            <Num label="Min. scenarios" value={draft.minScenarios} onChange={(v) => edit((p) => { p.minScenarios = v; })} />
          </div>
        </Card>

        {/* Scenarios */}
        <Card>
          <CardHeader title="Forward-looking scenarios" subtitle="FR-FLI / FR-ECL-03" />
          <div className="space-y-2 p-5">
            {draft.scenarios.map((s, i) => (
              <div key={i} className="grid grid-cols-3 items-center gap-2 rounded-lg bg-slate-50 p-2">
                <span className="text-xs font-medium text-slate-700">{s.name}</span>
                <Num label="Weight" value={s.weight} step={0.05} onChange={(v) => edit((p) => { p.scenarios[i].weight = v; })} />
                <Num label="PD ×" value={s.pdMultiplier} step={0.05} onChange={(v) => edit((p) => { p.scenarios[i].pdMultiplier = v; })} />
              </div>
            ))}
          </div>
        </Card>

        {/* PD */}
        <Card>
          <CardHeader title="Probability of Default (by segment)" subtitle="12-month & lifetime, as %" />
          <div className="space-y-2 p-5">
            {draft.pdParams.map((pd, i) => (
              <div key={i} className="grid grid-cols-3 items-center gap-2 rounded-lg bg-slate-50 p-2">
                <span className="text-xs font-medium text-slate-700">{pd.segment}</span>
                <Num label="Stage 1 %" value={+(pd.stage1 * 100).toFixed(2)} step={0.1} onChange={(v) => edit((p) => { p.pdParams[i].stage1 = v / 100; })} />
                <Num label="Stage 2 %" value={+(pd.stage2 * 100).toFixed(2)} step={0.1} onChange={(v) => edit((p) => { p.pdParams[i].stage2 = v / 100; })} />
              </div>
            ))}
          </div>
        </Card>

        {/* LGD */}
        <Card>
          <CardHeader title="Loss Given Default (by collateral)" subtitle="As %" />
          <div className="space-y-2 p-5">
            {draft.lgdParams.map((lg, i) => (
              <div key={i} className="grid grid-cols-2 items-center gap-2 rounded-lg bg-slate-50 p-2">
                <span className="text-xs font-medium text-slate-700">{lg.collateralType}</span>
                <Num label="LGD %" value={+(lg.lgd * 100).toFixed(0)} step={1} onChange={(v) => edit((p) => { p.lgdParams[i].lgd = v / 100; })} />
              </div>
            ))}
          </div>
        </Card>

        {/* Legacy regime (read-only display) */}
        <Card>
          <CardHeader title={`Legacy regime — ${draft.legacyRegimeName}`} subtitle="FR-TRN-01 · provisioning floor bands" />
          <div className="overflow-x-auto p-2">
            <table className="w-full whitespace-nowrap text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-slate-400">
                  <th className="px-3 py-1.5 font-medium">Classification</th>
                  <th className="px-3 py-1.5 text-right font-medium">DPD band</th>
                  <th className="px-3 py-1.5 text-right font-medium">Rate</th>
                </tr>
              </thead>
              <tbody>
                {draft.legacyBands.map((b, i) => (
                  <tr key={i} className="border-t border-slate-50">
                    <td className="px-3 py-1.5 text-slate-700">{b.classification}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums text-slate-500">{b.dpdLower}–{b.dpdUpper > 9999 ? '∞' : b.dpdUpper}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums text-slate-600">{pct(b.provisioningRate, 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* CET1 (read-only display) */}
        <Card>
          <CardHeader title="CET1 transitional schedule" subtitle="FR-TRN-05 · % added back, Years 1–n" />
          <div className="flex flex-wrap gap-2 p-5">
            {draft.cet1AddBackSchedule.map((p, i) => (
              <div key={i} className="rounded-lg bg-slate-50 px-3 py-2 text-center">
                <p className="text-[10px] text-slate-400">Year {i + 1}</p>
                <p className="text-sm font-medium tabular-nums text-slate-700">{(p * 100).toFixed(0)}%</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {canEdit && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Save new version */}
          <Card>
            <CardHeader title="Save as new version" subtitle="Versioned & approver-stamped (FR-CFG-05)" />
            <div className="flex flex-wrap items-end gap-2 p-5">
              <label className="flex-1">
                <span className="text-xs text-slate-600">New version label</span>
                <input value={meta.version} onChange={(e) => setMeta({ ...meta, version: e.target.value })} placeholder="e.g. 0.2" className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:border-brand-500 focus:outline-none" />
              </label>
              <label className="flex-1">
                <span className="text-xs text-slate-600">Approver</span>
                <input value={meta.approver} onChange={(e) => setMeta({ ...meta, approver: e.target.value })} placeholder="e.g. Board Risk Cttee" className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:border-brand-500 focus:outline-none" />
              </label>
              <button onClick={saveNewVersion} disabled={!meta.version} className="rounded-lg bg-brand-600 px-3 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
                Save version
              </button>
            </div>
          </Card>

          {/* Onboard new country */}
          <Card>
            <CardHeader title="Onboard a new country" subtitle="New profile, same schema — no engine change (UC-04)" />
            <div className="flex flex-wrap items-end gap-2 p-5">
              <label className="w-24">
                <span className="text-xs text-slate-600">Code</span>
                <input value={onboard.code} onChange={(e) => setOnboard({ ...onboard, code: e.target.value })} placeholder="LK" className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm uppercase focus:border-brand-500 focus:outline-none" />
              </label>
              <label className="flex-1">
                <span className="text-xs text-slate-600">Country name</span>
                <input value={onboard.name} onChange={(e) => setOnboard({ ...onboard, name: e.target.value })} placeholder="Sri Lanka" className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:border-brand-500 focus:outline-none" />
              </label>
              <button onClick={onboardCountry} disabled={!onboard.code || !onboard.name} className="rounded-lg border border-brand-600 px-3 py-2 text-xs font-semibold text-brand-700 hover:bg-brand-50 disabled:opacity-50">
                Clone &amp; onboard
              </button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
