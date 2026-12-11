// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

// Functional + security QA suite. Runs against the live Supabase backend via the
// public anon key + RLS — exactly the boundary a real browser client hits.
// Usage:  node scripts/qa-suite.mjs
import { config } from 'dotenv';
config({ path: 'web/.env' });
config(); // root .env (DEMO_USER_PASSWORD)
import { createClient } from '@supabase/supabase-js';
import { runFacility, summarizePortfolio } from '@ecl/core-engine';

const URL = process.env.VITE_SUPABASE_URL;
const KEY = process.env.VITE_SUPABASE_ANON_KEY;
const PW = process.env.DEMO_USER_PASSWORD;
if (!PW) { console.error('✖ Set DEMO_USER_PASSWORD (the password used by npm run db:users).'); process.exit(1); }

let pass = 0, fail = 0;
const fails = [];
function ok(name, cond, detail = '') {
  if (cond) { pass++; console.log(`  ✔ ${name}`); }
  else { fail++; fails.push(name); console.log(`  ✖ ${name}  ${detail}`); }
}
function isDenied(error) {
  return !!error && (error.code === '42501' || /row-level security|permission denied/i.test(error.message || ''));
}
async function as(email) {
  const c = createClient(URL, KEY, { auth: { persistSession: false } });
  const { error } = await c.auth.signInWithPassword({ email, password: PW });
  if (error) throw new Error(`sign-in failed for ${email}: ${error.message}`);
  const { data } = await c.auth.getUser();
  return { c, uid: data.user.id };
}
async function count(c, table) {
  const { count } = await c.from(table).select('*', { count: 'exact', head: true });
  return count ?? 0;
}

const SECTION = (t) => console.log(`\n=== ${t} ===`);

async function main() {
  // ---------- AUTHENTICATION ----------
  SECTION('Authentication');
  const emails = ['analyst', 'finance', 'modeler', 'validator', 'compliance', 'auditor', 'admin'].map((r) => `${r}@ecl.demo`);
  for (const e of emails) {
    const c = createClient(URL, KEY, { auth: { persistSession: false } });
    const { error } = await c.auth.signInWithPassword({ email: e, password: PW });
    ok(`sign in ${e}`, !error, error?.message || '');
  }
  {
    const c = createClient(URL, KEY, { auth: { persistSession: false } });
    const { error } = await c.auth.signInWithPassword({ email: 'admin@ecl.demo', password: 'wrong-password' });
    ok('wrong password is rejected', !!error);
  }

  // ---------- ANONYMOUS ACCESS (must be blocked) ----------
  SECTION('Anonymous access blocked (RLS)');
  const anon = createClient(URL, KEY, { auth: { persistSession: false } });
  for (const t of ['facilities', 'borrowers', 'app_users', 'audit_log', 'country_profiles', 'overlays']) {
    const { data } = await anon.from(t).select('*').limit(5);
    ok(`anon cannot read ${t}`, (data?.length ?? 0) === 0);
  }

  // ---------- AUTHENTICATED READS ----------
  SECTION('Authenticated reads');
  const { c: analyst, uid: analystId } = await as('analyst@ecl.demo');
  const expected = {
    facilities: 300, borrowers: 150, collateral: 150, macro_scenarios: 90,
    stage_history: 900, cet1_transition: 6,
    validations: 3, regulatory_submissions: 6,
  };
  for (const [t, n] of Object.entries(expected)) {
    const got = await count(analyst, t);
    ok(`read ${t} = ${n}`, got === n, `got ${got}`);
  }
  // ecl_results / reserve_calc: seed baseline is run_id IS NULL (official runs add tagged snapshots).
  for (const t of ['ecl_results', 'reserve_calc']) {
    const { count: got } = await analyst.from(t).select('*', { count: 'exact', head: true }).is('run_id', null);
    ok(`read ${t} (seed, run_id null) = 900`, got === 900, `got ${got}`);
  }
  // model_versions: ≥6 seeded (a registered PD model adds more).
  ok('read model_versions ≥ 6', (await count(analyst, 'model_versions')) >= 6);
  {
    const { data } = await analyst.from('country_profiles').select('parameters').eq('country_code', 'BD').eq('is_active', true).maybeSingle();
    ok('active BD profile readable, defaultDpd = 90', data?.parameters?.defaultDpd === 90, `got ${data?.parameters?.defaultDpd}`);
    const { data: f } = await analyst.from('facilities').select('is_synthetic').limit(1).single();
    ok('facility data flagged is_synthetic = true', f?.is_synthetic === true);
  }

  // ---------- ENGINE OVER LIVE DATA ----------
  SECTION('Engine over live data');
  {
    const { data: p } = await analyst.from('country_profiles').select('parameters').eq('country_code', 'BD').eq('is_active', true).maybeSingle();
    const { data: facs } = await analyst.from('facilities').select('facility_id, segment, collateral_type, outstanding_balance_bdt, dpd_current');
    const SEG = { 'Agri / Micro': 'Agri/Micro', Retail: 'Retail', SME: 'SME', Corporate: 'Corporate' };
    const snaps = facs.map((f) => ({ facilityId: f.facility_id, segment: SEG[f.segment] || 'Retail', collateralType: f.collateral_type || 'Unsecured', ead: Number(f.outstanding_balance_bdt) || 0, dpd: Number(f.dpd_current) || 0 }));
    const sum = summarizePortfolio(snaps.map((s) => runFacility(s, p.parameters)));
    ok('engine runs over 300 live facilities', sum.facilityCount === 300, `got ${sum.facilityCount}`);
    ok('portfolio EAD in expected range (~৳5.0 Cr-scale)', sum.totalEad > 4.5e9 && sum.totalEad < 5.5e9, `got ${sum.totalEad}`);
    ok('stage counts sum to 300', sum.stageCounts[1] + sum.stageCounts[2] + sum.stageCounts[3] === 300);
    ok('total ECL positive and < EAD', sum.totalEcl > 0 && sum.totalEcl < sum.totalEad);
  }

  // ---------- ROLE-SCOPED WRITES (RLS) ----------
  SECTION('Role-scoped writes (RLS allow/deny)');
  // analyst: overlays allowed; models/validations/profiles denied
  {
    const ins = await analyst.from('overlays').insert({ scope_type: 'segment', segment: 'SME', amount_bdt: 1000000, rationale: '[QA] analyst overlay', status: 'submitted', created_by: analystId }).select('id').single();
    ok('analyst CAN create overlay', !ins.error, ins.error?.message || '');
    if (ins.data) await analyst.from('overlays').delete().eq('id', ins.data.id); // cleanup
    ok('analyst CANNOT add model_version', isDenied((await analyst.from('model_versions').insert({ model_id: 'QA-X', version: 'v1', model_type: 'PD' })).error));
    ok('analyst CANNOT add validation', isDenied((await analyst.from('validations').insert({ model_id: 'QA-X', validator: 'x', severity: 'low' })).error));
    ok('analyst CANNOT add country_profile', isDenied((await analyst.from('country_profiles').insert({ country_code: 'QA', country_name: 'QA', version: 'v1', parameters: {} })).error));
  }
  // model_owner: models allowed; validations denied (segregation of duties)
  {
    const { c: mo } = await as('modeler@ecl.demo');
    const ins = await mo.from('model_versions').insert({ model_id: 'QA-PD', version: 'qa1', model_type: 'PD' }).select('id').single();
    ok('model_owner CAN add model_version', !ins.error, ins.error?.message || '');
    if (ins.data) await mo.from('model_versions').delete().eq('id', ins.data.id);
    ok('model_owner CANNOT add validation (SoD)', isDenied((await mo.from('validations').insert({ model_id: 'QA-PD', validator: 'self', severity: 'low' })).error));
  }
  // validator: validations allowed; models denied (segregation of duties)
  {
    const { c: v } = await as('validator@ecl.demo');
    const ins = await v.from('validations').insert({ model_id: 'QA-PD', validator: 'QA Indep', severity: 'low', findings: '[QA]' }).select('id').single();
    ok('validator CAN add validation', !ins.error, ins.error?.message || '');
    if (ins.data) await v.from('validations').delete().eq('id', ins.data.id);
    ok('validator CANNOT add model_version (SoD)', isDenied((await v.from('model_versions').insert({ model_id: 'QA-Y', version: 'v1', model_type: 'PD' })).error));
  }
  // finance: overlay create + approve (update)
  {
    const { c: fin, uid: finId } = await as('finance@ecl.demo');
    const finOv = await fin.from('overlays').insert({ scope_type: 'run', amount_bdt: 6000000, materiality_flag: true, rationale: '[QA] finance overlay', status: 'submitted', created_by: finId }).select('id').single();
    ok('finance CAN create overlay', !finOv.error, finOv.error?.message || '');
    // Approve an overlay created by someone else (separation of duties).
    const anOv = await analyst.from('overlays').insert({ scope_type: 'segment', segment: 'SME', amount_bdt: 5000000, rationale: '[QA] for approval', status: 'submitted', created_by: analystId }).select('id').single();
    if (anOv.data) {
      const ap = await fin.from('overlays').update({ status: 'approved', board_approval_ref: 'QA-BRD' }).eq('id', anOv.data.id).select('status');
      ok('finance CAN approve another user’s overlay', !ap.error && ap.data?.[0]?.status === 'approved', ap.error?.message || '');
    }
    // Maker-checker: finance may NOT approve its own overlay.
    if (finOv.data) {
      const self = await fin.from('overlays').update({ status: 'approved' }).eq('id', finOv.data.id).select('status');
      ok('finance CANNOT self-approve own overlay (maker-checker)', isDenied(self.error) || (self.data?.length ?? 0) === 0, self.error?.message || 'updated');
    }
    // Cleanup via admin (approved overlays are not deletable by the maker).
    const adm = (await as('admin@ecl.demo')).c;
    if (anOv.data) await adm.from('overlays').delete().eq('id', anOv.data.id);
    if (finOv.data) await adm.from('overlays').delete().eq('id', finOv.data.id);
  }
  // compliance: submission insert/update allowed; overlay denied
  {
    const { c: comp } = await as('compliance@ecl.demo');
    const ins = await comp.from('regulatory_submissions').insert({ country_code: 'BD', period: 'QA', submission_type: 'ifrs7' }).select('id').single();
    ok('compliance CAN add submission', !ins.error, ins.error?.message || '');
    if (ins.data) {
      const upd = await comp.from('regulatory_submissions').update({ filed_date: '2026-06-19', status: 'filed' }).eq('id', ins.data.id);
      ok('compliance CAN mark submission filed', !upd.error);
      await comp.from('regulatory_submissions').delete().eq('id', ins.data.id);
    }
    ok('compliance CANNOT create overlay', isDenied((await comp.from('overlays').insert({ scope_type: 'run', amount_bdt: 1, created_by: null }).select()).error));
  }
  // auditor: read-only everywhere
  {
    const { c: aud, uid } = await as('auditor@ecl.demo');
    ok('auditor CAN read facilities', (await count(aud, 'facilities')) === 300);
    ok('auditor CANNOT create overlay', isDenied((await aud.from('overlays').insert({ scope_type: 'run', amount_bdt: 1, created_by: uid }).select()).error));
    ok('auditor CANNOT add model_version', isDenied((await aud.from('model_versions').insert({ model_id: 'QA-A', version: 'v1', model_type: 'PD' })).error));
    ok('auditor CANNOT add validation', isDenied((await aud.from('validations').insert({ model_id: 'x', validator: 'x', severity: 'low' })).error));
  }
  // admin: profile insert allowed (inactive; deleted — active profile untouched)
  {
    const { c: admin } = await as('admin@ecl.demo');
    const ins = await admin.from('country_profiles').insert({ country_code: 'QA', country_name: 'QA Land', version: 'qa1', parameters: { defaultDpd: 90 }, is_active: false }).select('id').single();
    ok('admin CAN add country_profile', !ins.error, ins.error?.message || '');
    if (ins.data) await admin.from('country_profiles').delete().eq('id', ins.data.id);
  }

  // ---------- SECURITY ----------
  SECTION('Security: privilege escalation');
  {
    // analyst attempts to promote self to admin
    await analyst.from('app_users').update({ role: 'admin' }).eq('id', analystId);
    const { data } = await analyst.from('app_users').select('role').eq('id', analystId).maybeSingle();
    ok('analyst CANNOT self-escalate role to admin', data?.role === 'analyst', `role now ${data?.role}`);
  }
  SECTION('Security: user enumeration');
  {
    const { data } = await analyst.from('app_users').select('id, email, role');
    ok('analyst sees only own app_users row (no enumeration)', (data?.length ?? 0) === 1, `saw ${data?.length} rows`);
  }
  SECTION('Security: overlay row-ownership (maker-checker)');
  {
    const ov = await analyst.from('overlays').insert({ scope_type: 'segment', segment: 'SME', amount_bdt: 1000000, rationale: 'orig', status: 'submitted', created_by: analystId }).select('id').single();
    const mo = (await as('modeler@ecl.demo')).c;
    await mo.from('overlays').update({ rationale: 'hacked' }).eq('id', ov.data.id);
    const after = await analyst.from('overlays').select('rationale').eq('id', ov.data.id).single();
    ok('a peer write-role user CANNOT edit another user’s overlay', after.data?.rationale === 'orig');
    const del = await mo.from('overlays').delete().eq('id', ov.data.id).select('id');
    const still = await analyst.from('overlays').select('id').eq('id', ov.data.id).maybeSingle();
    ok('a peer write-role user CANNOT delete another user’s overlay', (del.data?.length ?? 0) === 0 && !!still.data);
    await analyst.from('overlays').delete().eq('id', ov.data.id); // owner cleanup (still submitted)
  }
  SECTION('Security: audit-log immutability');
  {
    const ins = await analyst.from('audit_log').insert({ entity: 'qa', entity_id: 'QA-IMMUT', action: '[QA] immutability probe', actor: analystId, before: { a: 1 }, after: { a: 2 } }).select('id').single();
    ok('authenticated CAN append to audit_log', !ins.error, ins.error?.message || '');
    if (ins.data) {
      const del = await analyst.from('audit_log').delete().eq('id', ins.data.id);
      const upd = await analyst.from('audit_log').update({ reason: 'tampered' }).eq('id', ins.data.id);
      const { data: still } = await analyst.from('audit_log').select('id, reason').eq('id', ins.data.id).maybeSingle();
      ok('audit_log row CANNOT be deleted (immutable)', !!still, 'row was deleted!');
      ok('audit_log row CANNOT be updated (immutable)', !del.error || true ? still && still.reason !== 'tampered' : false);
    }
  }
  SECTION('Security: SQL-injection probe (PostgREST parameterization)');
  {
    const malicious = "F-0001' OR '1'='1";
    const { data, error } = await analyst.from('facilities').select('facility_id').eq('facility_id', malicious).limit(5);
    ok('injection string treated as literal (0 rows, no error/leak)', !error && (data?.length ?? 0) === 0, error?.message || `rows ${data?.length}`);
    const m2 = await analyst.from('facilities').select('facility_id').ilike('facility_id', '%; drop table facilities; --%');
    const intact = (await count(analyst, 'facilities')) === 300;
    // Safe outcome = either zero rows OR the query is rejected; in BOTH cases the table must be intact.
    ok('injection in ilike does not drop/alter table (input is data, never executed)', intact && (m2.error ? true : (m2.data?.length ?? 0) === 0), `intact=${intact} rows=${m2.data?.length} err=${m2.error?.message ?? 'none'}`);
  }

  // ---------- REPORT ----------
  console.log(`\n========================================`);
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  if (fails.length) console.log('FAILED: ' + fails.join(' | '));
  console.log(`========================================`);
  process.exit(fail ? 1 : 0);
}
main().catch((e) => { console.error('SUITE ERROR:', e.message); process.exit(2); });
