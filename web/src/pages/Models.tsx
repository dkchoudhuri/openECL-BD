// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import { useState } from 'react';
import { useTable } from '../data/useTable';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { Card, CardHeader } from '../components/ui';

interface ModelRow {
  id: string;
  model_id: string;
  version: string;
  model_type: string | null;
  effective_date: string | null;
  calibration_window: string | null;
  approver: string | null;
  approved_at: string | null;
}
interface ValidationRow {
  id: string;
  model_id: string | null;
  validator: string | null;
  scope: string | null;
  findings: string | null;
  severity: string | null;
  submission_date: string | null;
  remediation_due: string | null;
}

const SEVERITY_STYLE: Record<string, string> = {
  high: 'bg-rose-50 text-rose-700 ring-rose-200',
  medium: 'bg-amber-50 text-amber-700 ring-amber-200',
  low: 'bg-brand-50 text-brand-700 ring-brand-200',
};

export default function Models() {
  const { role } = useAuth();
  const canModel = role === 'model_owner' || role === 'admin';
  const canValidate = role === 'validator' || role === 'admin';

  const models = useTable<ModelRow>('model_versions', '*', { column: 'model_id', ascending: true });
  const validations = useTable<ValidationRow>('validations', '*', { column: 'severity', ascending: true });

  const [mForm, setMForm] = useState({ model_id: '', version: 'v1.0', model_type: 'PD', calibration_window: '' });
  const [vForm, setVForm] = useState({ model_id: '', validator: '', severity: 'low', findings: '' });
  const [notice, setNotice] = useState<string | null>(null);

  async function addModel() {
    if (!supabase) return;
    const { error } = await supabase.from('model_versions').insert({
      model_id: mForm.model_id,
      version: mForm.version,
      model_type: mForm.model_type,
      effective_date: new Date().toISOString().slice(0, 10),
      calibration_window: mForm.calibration_window || null,
    });
    setNotice(error ? 'Failed: ' + error.message : 'Model version added.');
    if (!error) {
      setMForm({ model_id: '', version: 'v1.0', model_type: 'PD', calibration_window: '' });
      models.refetch();
    }
  }

  async function addValidation() {
    if (!supabase) return;
    const { error } = await supabase.from('validations').insert({
      model_id: vForm.model_id,
      validator: vForm.validator,
      severity: vForm.severity,
      findings: vForm.findings || null,
      submission_date: new Date().toISOString().slice(0, 10),
    });
    setNotice(error ? 'Failed: ' + error.message : 'Validation recorded.');
    if (!error) {
      setVForm({ model_id: '', validator: '', severity: 'low', findings: '' });
      validations.refetch();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-sm font-semibold text-slate-700">Models &amp; validation</h2>
        <p className="text-xs text-slate-500">
          Versioned PD/LGD/EAD/FLI models and independent validation — validator access is segregated from model development (FR-MDL-01/04, UC-03)
        </p>
      </div>
      {notice && <p className="text-xs text-slate-600">{notice}</p>}

      {/* Model versions */}
      <Card>
        <CardHeader title="Model versions" subtitle="Each with effective date, calibration window, and approver" />
        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-400">
                <th className="px-3 py-2.5 sm:px-4 font-medium">Model</th>
                <th className="px-3 py-2.5 sm:px-4 font-medium">Version</th>
                <th className="px-3 py-2.5 sm:px-4 font-medium">Type</th>
                <th className="px-3 py-2.5 sm:px-4 font-medium">Calibration window</th>
                <th className="px-3 py-2.5 sm:px-4 font-medium">Approver</th>
              </tr>
            </thead>
            <tbody>
              {models.rows.map((m) => (
                <tr key={m.id} className="border-b border-slate-50">
                  <td className="px-3 py-2.5 sm:px-4 font-medium text-slate-700">{m.model_id}</td>
                  <td className="px-3 py-2.5 sm:px-4 text-slate-600">{m.version}</td>
                  <td className="px-3 py-2.5 sm:px-4"><span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">{m.model_type}</span></td>
                  <td className="px-3 py-2.5 sm:px-4 text-xs text-slate-500">{m.calibration_window ?? '—'}</td>
                  <td className="px-3 py-2.5 sm:px-4 text-xs text-slate-600">{m.approver ?? <span className="text-amber-600">Pending</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {canModel && (
          <div className="flex flex-wrap items-end gap-2 border-t border-slate-100 p-4">
            <input placeholder="Model ID" value={mForm.model_id} onChange={(e) => setMForm({ ...mForm, model_id: e.target.value })} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs" />
            <input placeholder="Version" value={mForm.version} onChange={(e) => setMForm({ ...mForm, version: e.target.value })} className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs" />
            <select value={mForm.model_type} onChange={(e) => setMForm({ ...mForm, model_type: e.target.value })} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs">
              {['PD', 'LGD', 'EAD', 'FLI'].map((t) => <option key={t}>{t}</option>)}
            </select>
            <input placeholder="Calibration window" value={mForm.calibration_window} onChange={(e) => setMForm({ ...mForm, calibration_window: e.target.value })} className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs" />
            <button onClick={addModel} disabled={!mForm.model_id} className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50">Add model</button>
          </div>
        )}
      </Card>

      {/* Validations */}
      <Card>
        <CardHeader title="Independent validations" subtitle="Findings, severity, and remediation tracking" />
        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-400">
                <th className="px-3 py-2.5 sm:px-4 font-medium">Model</th>
                <th className="px-3 py-2.5 sm:px-4 font-medium">Validator</th>
                <th className="px-3 py-2.5 sm:px-4 font-medium">Severity</th>
                <th className="px-3 py-2.5 sm:px-4 font-medium">Findings</th>
                <th className="px-3 py-2.5 sm:px-4 font-medium">Remediation due</th>
              </tr>
            </thead>
            <tbody>
              {validations.rows.map((v) => (
                <tr key={v.id} className="border-b border-slate-50 align-top">
                  <td className="px-3 py-2.5 sm:px-4 font-medium text-slate-700">{v.model_id}</td>
                  <td className="px-3 py-2.5 sm:px-4 text-xs text-slate-600">{v.validator}</td>
                  <td className="px-3 py-2.5 sm:px-4">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${SEVERITY_STYLE[v.severity ?? 'low']}`}>{v.severity}</span>
                  </td>
                  <td className="px-3 py-2.5 sm:px-4 max-w-md whitespace-normal text-xs text-slate-500">{v.findings ?? '—'}</td>
                  <td className="px-3 py-2.5 sm:px-4 text-xs text-slate-500">{v.remediation_due ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {canValidate ? (
          <div className="flex flex-wrap items-end gap-2 border-t border-slate-100 p-4">
            <input placeholder="Model ID" value={vForm.model_id} onChange={(e) => setVForm({ ...vForm, model_id: e.target.value })} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs" />
            <input placeholder="Validator" value={vForm.validator} onChange={(e) => setVForm({ ...vForm, validator: e.target.value })} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs" />
            <select value={vForm.severity} onChange={(e) => setVForm({ ...vForm, severity: e.target.value })} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs">
              {['low', 'medium', 'high'].map((t) => <option key={t}>{t}</option>)}
            </select>
            <input placeholder="Findings" value={vForm.findings} onChange={(e) => setVForm({ ...vForm, findings: e.target.value })} className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs" />
            <button onClick={addValidation} disabled={!vForm.model_id || !vForm.validator} className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50">Record validation</button>
          </div>
        ) : (
          <div className="border-t border-slate-100 px-4 py-3 text-xs text-slate-400">
            Only an independent validator (or admin) may record validations — model owners are intentionally excluded (FR-MDL-04).
          </div>
        )}
      </Card>
    </div>
  );
}
