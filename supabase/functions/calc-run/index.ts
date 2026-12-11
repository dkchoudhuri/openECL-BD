// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

// Supabase Edge Function: calc-run
//
// Produces an OFFICIAL, versioned ECL calculation run using the SAME core engine
// the browser uses, and writes immutable per-facility snapshots tagged with the
// new run_id — giving exact historical reproduction (UC-12 / FR-GOV-05).
//
// Auth: caller must be authenticated and hold the finance or admin role.
// Privileged writes (snapshots) use the service-role key.
//
// Deploy:  supabase functions deploy calc-run --project-ref <ref>
// Prereq:  run `npm run edge:prepare` first to vendor the compiled engine into ./_engine
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
// @ts-ignore — vendored compiled engine (see scripts/prepare-edge.mjs)
import { runFacility, summarizePortfolio } from './_engine/index.js';

const SEGMENT_MAP: Record<string, string> = {
  'Agri / Micro': 'Agri/Micro', 'Agri/Micro': 'Agri/Micro',
  Retail: 'Retail', SME: 'SME', Corporate: 'Corporate',
};
const VALID_COLLATERAL = ['Land / Building', 'Cash / FDR', 'Plant & Machinery', 'Inventory / Stock', 'Unsecured'];

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const url = Deno.env.get('SUPABASE_URL')!;
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const authHeader = req.headers.get('Authorization') ?? '';

  // 1) Identify and authorize the caller.
  const userClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData?.user) return json({ error: 'Not authenticated' }, 401);
  const userId = userData.user.id;

  const { data: me } = await userClient.from('app_users').select('role').eq('id', userId).maybeSingle();
  if (!me || !['finance', 'admin'].includes(me.role)) {
    return json({ error: 'Only finance or admin may execute an official run.' }, 403);
  }

  // 2) Service-role client for privileged reads/writes (snapshots).
  const admin = createClient(url, serviceKey);

  const { data: profRow } = await admin
    .from('country_profiles').select('version, parameters')
    .eq('country_code', 'BD').eq('is_active', true).maybeSingle();
  if (!profRow) return json({ error: 'No active Bangladesh country profile.' }, 400);
  const profile = profRow.parameters;

  const { data: facs, error: facErr } = await admin
    .from('facilities').select('facility_id, segment, collateral_type, outstanding_balance_bdt, limit_bdt, interest_rate_pct, dpd_current');
  if (facErr) return json({ error: facErr.message }, 500);

  const period = new Date().toISOString().slice(0, 10);
  const snapshots = (facs ?? []).map((f: any) => ({
    facilityId: f.facility_id,
    segment: SEGMENT_MAP[f.segment] ?? 'Retail',
    collateralType: VALID_COLLATERAL.includes(f.collateral_type) ? f.collateral_type : 'Unsecured',
    ead: Number(f.outstanding_balance_bdt) || 0,
    limit: f.limit_bdt != null ? Number(f.limit_bdt) : undefined,
    interestRatePct: f.interest_rate_pct != null ? Number(f.interest_rate_pct) : undefined,
    dpd: Number(f.dpd_current) || 0,
  }));
  const results = snapshots.map((s: any) => runFacility(s, profile));
  const summary = summarizePortfolio(results);

  // 3) Create the run header.
  const { data: run, error: runErr } = await admin.from('calc_runs').insert({
    country_code: 'BD', profile_version: profRow.version, period_date: period,
    run_type: 'official', status: 'reconciled', created_by: userId,
    facility_count: summary.facilityCount, total_ead: summary.totalEad, total_ecl: summary.totalEcl,
    total_higher_of: summary.totalHigherOf, total_llr: summary.totalLlrShortfall, coverage: summary.coverageRatio,
    notes: 'Official run via Edge Function',
  }).select('id').single();
  if (runErr) return json({ error: runErr.message }, 500);
  const runId = run.id;

  // 4) Write immutable per-facility snapshots tagged with run_id.
  const eclRows = results.map((r: any, i: number) => ({
    facility_id: r.facilityId, period_date: period, stage: r.staging.stage,
    segment: snapshots[i].segment, collateral_type: snapshots[i].collateralType,
    pd_applicable: r.ecl.pd, lgd: r.ecl.lgd, ead_bdt: r.ecl.ead, ecl_base_bdt: r.ecl.eclBase,
    weighted_multiplier: r.ecl.weightedMultiplier, scenario_weighted_ecl_bdt: r.ecl.scenarioWeightedEcl,
    run_id: runId, is_synthetic: true,
  }));
  const reserveRows = results.map((r: any) => ({
    facility_id: r.facilityId, period_date: period, ecl_amount_bdt: r.ecl.scenarioWeightedEcl,
    legacy_provision_bdt: r.legacy.provisionAmount, higher_of_bdt: r.reserve.higherOf,
    llr_shortfall_bdt: r.reserve.llrShortfall, run_id: runId, is_synthetic: true,
  }));

  for (let i = 0; i < eclRows.length; i += 500) {
    const { error } = await admin.from('ecl_results').insert(eclRows.slice(i, i + 500));
    if (error) return json({ error: `ecl_results insert: ${error.message}`, run_id: runId }, 500);
  }
  for (let i = 0; i < reserveRows.length; i += 500) {
    const { error } = await admin.from('reserve_calc').insert(reserveRows.slice(i, i + 500));
    if (error) return json({ error: `reserve_calc insert: ${error.message}`, run_id: runId }, 500);
  }

  return json({
    run_id: runId, profile_version: profRow.version, period,
    summary: {
      facilityCount: summary.facilityCount, totalEcl: summary.totalEcl,
      totalHigherOf: summary.totalHigherOf, totalLlr: summary.totalLlrShortfall,
      coverage: summary.coverageRatio,
    },
  });
});
