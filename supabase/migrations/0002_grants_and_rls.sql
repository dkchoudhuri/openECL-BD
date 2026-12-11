-- SPDX-License-Identifier: AGPL-3.0-only
-- Copyright (C) 2026 Daipayan Kar Choudhuri

-- =====================================================================
-- 0002 — Role grants + RLS read policies
--
-- Tables created by the `postgres` user via raw SQL don't inherit Supabase's
-- default grants to the anon/authenticated roles, so PostgREST returns
-- "permission denied". Grant table access here; RLS (enabled in 0001) remains
-- the row-level gate. Read policies are rewritten to target the `authenticated`
-- role directly rather than relying on auth.role().
-- =====================================================================

-- Schema + object privileges (RLS still restricts what is actually returned).
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- Make sure objects created later also get these grants.
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated, service_role;
alter default privileges in schema public
  grant usage, select on sequences to authenticated, service_role;

-- Rewrite per-table read policies to target the authenticated role.
do $$
declare t text;
begin
  foreach t in array array[
    'country_profiles','borrowers','facilities','collateral','macro_scenarios',
    'stage_history','brpd15_legacy','ecl_results','reserve_calc','cet1_transition',
    'calc_runs','overlays','model_versions','validations','regulatory_submissions','audit_log'
  ]
  loop
    execute format('drop policy if exists %I_read on %I;', t, t);
    execute format(
      'create policy %I_read on %I for select to authenticated using (true);',
      t, t
    );
  end loop;
end $$;
