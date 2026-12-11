-- SPDX-License-Identifier: AGPL-3.0-only
-- Copyright (C) 2026 Daipayan Kar Choudhuri

-- =====================================================================
-- 0005 — Official calculation runs: summary columns + snapshot indexes
--
-- An "official run" (created by the calc-run Edge Function) writes a calc_runs
-- row plus per-facility ecl_results / reserve_calc snapshots tagged with run_id,
-- giving an exactly reproducible historical record (UC-12 / FR-GOV-05). These
-- columns cache the run-level totals so the runs list is cheap to render.
-- =====================================================================

alter table calc_runs
  add column if not exists facility_count  integer,
  add column if not exists total_ead       numeric,
  add column if not exists total_ecl       numeric,
  add column if not exists total_higher_of numeric,
  add column if not exists total_llr        numeric,
  add column if not exists coverage         numeric;

create index if not exists ecl_results_run_id_idx  on ecl_results (run_id);
create index if not exists reserve_calc_run_id_idx on reserve_calc (run_id);
