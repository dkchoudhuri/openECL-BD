-- SPDX-License-Identifier: AGPL-3.0-only
-- Copyright (C) 2026 Daipayan Kar Choudhuri

-- =====================================================================
-- IFRS 9 ECL Portal — initial schema (Phase 0)
-- Bangladesh first-country instantiation. Canonical data model per SRS §4,
-- plus governance/workflow tables and role-based access control.
--
-- Conventions:
--   * Every business record carries is_synthetic + source_system + ingested_at
--     so seed and real data can never be silently mixed (FR-DM-03 / FR-DEMO-02).
--   * Jurisdiction specifics live in country_profiles.parameters (jsonb), shaped
--     exactly like the engine's CountryProfile (FR-CFG-01).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Roles & users (SRS §2.3)
-- ---------------------------------------------------------------------
create type app_role as enum (
  'analyst',      -- credit risk / ECL analyst
  'finance',      -- financial controller
  'model_owner',  -- quantitative modeller
  'validator',    -- independent model validator (segregated from model_owner)
  'compliance',   -- regulatory reporting officer
  'auditor',      -- read-only
  'admin'         -- IT / data administrator
);

-- One row per authenticated user, linked to Supabase auth.users.
create table app_users (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text,
  full_name   text,
  role        app_role not null default 'auditor',
  created_at  timestamptz not null default now()
);

-- Returns the calling user's role (or null if unauthenticated).
create or replace function current_app_role()
returns app_role
language sql stable security definer set search_path = public
as $$
  select role from app_users where id = auth.uid();
$$;

-- ---------------------------------------------------------------------
-- Country configuration profiles (SRS §3.3, §10)
-- ---------------------------------------------------------------------
create table country_profiles (
  id             uuid primary key default gen_random_uuid(),
  country_code   text not null,
  country_name   text not null,
  version        text not null,
  parameters     jsonb not null,          -- shape == engine CountryProfile
  effective_date date,
  approver       text,
  approved_at    timestamptz,
  is_active      boolean not null default false,
  created_at     timestamptz not null default now(),
  unique (country_code, version)
);

-- ---------------------------------------------------------------------
-- Canonical business data (SRS §4 / seed workbook sheets)
-- ---------------------------------------------------------------------
create table borrowers (
  borrower_id        text primary key,
  borrower_name      text,
  segment            text,
  sector             text,
  internal_rating    text,
  external_rating    text,
  related_party_flag boolean,
  onboarding_date    date,
  is_synthetic       boolean not null default true,
  source_system      text not null default 'seed-generator',
  ingested_at        timestamptz not null default now()
);

create table facilities (
  facility_id             text primary key,
  borrower_id             text references borrowers (borrower_id),
  product_type            text,
  currency                text default 'BDT',
  origination_date        date,
  limit_bdt               numeric,
  outstanding_balance_bdt numeric,
  interest_rate_pct       numeric,
  dpd_current             integer,
  segment                 text,
  collateral_type         text,
  in_ts_subset            boolean,
  is_synthetic            boolean not null default true,
  source_system           text not null default 'seed-generator',
  ingested_at             timestamptz not null default now()
);
create index on facilities (borrower_id);
create index on facilities (segment);

create table collateral (
  collateral_id        text primary key,
  facility_id          text references facilities (facility_id),
  type                 text,
  valuation_date       date,
  valuation_amount_bdt numeric,
  haircut_pct          numeric,
  adjusted_value_bdt   numeric,
  is_synthetic         boolean not null default true
);
create index on collateral (facility_id);

create table macro_scenarios (
  id                 bigint generated always as identity primary key,
  scenario           text not null,
  month_index        integer not null,
  scenario_date      date,
  gdp_growth_pct     numeric,
  inflation_pct      numeric,
  unemployment_pct   numeric,
  fx_rate_bdt_usd    numeric,
  probability_weight numeric,
  is_synthetic       boolean not null default true,
  unique (scenario, month_index)
);

create table stage_history (
  id              bigint generated always as identity primary key,
  facility_id     text references facilities (facility_id),
  month_index     integer,
  period_date     date not null,
  dpd             integer,
  balance_bdt     numeric,
  stage           smallint check (stage in (1, 2, 3)),
  sicr_trigger    text,
  default_flag    boolean,
  forbearance_flag boolean,
  is_synthetic    boolean not null default true,
  unique (facility_id, period_date)
);
create index on stage_history (period_date);

create table brpd15_legacy (
  id                   bigint generated always as identity primary key,
  facility_id          text references facilities (facility_id),
  period_date          date not null,
  dpd                  integer,
  classification       text,
  provisioning_rate    numeric,
  provision_amount_bdt numeric,
  is_synthetic         boolean not null default true,
  unique (facility_id, period_date)
);
create index on brpd15_legacy (period_date);

create table ecl_results (
  id                       bigint generated always as identity primary key,
  facility_id              text references facilities (facility_id),
  period_date              date not null,
  stage                    smallint check (stage in (1, 2, 3)),
  segment                  text,
  collateral_type          text,
  pd_applicable            numeric,
  lgd                      numeric,
  ead_bdt                  numeric,
  ecl_base_bdt             numeric,
  weighted_multiplier      numeric,
  scenario_weighted_ecl_bdt numeric,
  run_id                   uuid,
  is_synthetic             boolean not null default true,
  unique (facility_id, period_date, run_id)
);
create index on ecl_results (period_date);

create table reserve_calc (
  id                   bigint generated always as identity primary key,
  facility_id          text references facilities (facility_id),
  period_date          date not null,
  ecl_amount_bdt       numeric,
  legacy_provision_bdt numeric,
  higher_of_bdt        numeric,
  llr_shortfall_bdt    numeric,
  run_id               uuid,
  is_synthetic         boolean not null default true,
  unique (facility_id, period_date, run_id)
);

create table cet1_transition (
  id                      bigint generated always as identity primary key,
  transition_year         integer,
  pct_added_back_to_cet1  numeric,
  sample_day1_impact_bdt  numeric,
  amortised_addback_bdt   numeric,
  is_synthetic            boolean not null default true
);

-- ---------------------------------------------------------------------
-- Governance & workflow (SRS §6.6–6.8) — beyond the seed workbook
-- ---------------------------------------------------------------------
create table calc_runs (
  id             uuid primary key default gen_random_uuid(),
  country_code   text not null default 'BD',
  profile_version text,
  period_date    date,
  run_type       text not null default 'official',  -- 'what-if' | 'official'
  status         text not null default 'draft',     -- draft | reconciled | approved | filed
  created_by     uuid references app_users (id),
  created_at     timestamptz not null default now(),
  notes          text
);

create table overlays (
  id                 uuid primary key default gen_random_uuid(),
  scope_type         text not null,        -- 'facility' | 'segment' | 'run'
  facility_id        text references facilities (facility_id),
  segment            text,
  amount_bdt         numeric not null,
  rationale          text,
  materiality_flag   boolean default false,
  board_approval_ref text,
  status             text not null default 'draft', -- draft | submitted | approved | rejected | expired
  created_by         uuid references app_users (id),
  created_at         timestamptz not null default now(),
  expiry_date        date
);

create table model_versions (
  id                uuid primary key default gen_random_uuid(),
  model_id          text not null,
  version           text not null,
  model_type        text,                  -- PD | LGD | EAD | FLI
  effective_date    date,
  calibration_window text,
  approver          text,
  approved_at       timestamptz,
  unique (model_id, version)
);

create table validations (
  id              uuid primary key default gen_random_uuid(),
  model_id        text,
  validator       text,                    -- must be segregated from model_owner
  scope           text,
  findings        text,
  severity        text,                    -- high | medium | low
  submission_date date,
  remediation_due date,
  created_at      timestamptz not null default now()
);

create table regulatory_submissions (
  id              uuid primary key default gen_random_uuid(),
  country_code    text not null default 'BD',
  period          text,
  submission_type text,                    -- framework | statement_of_changes | reconciliation | ifrs7
  due_date        date,
  filed_date      date,
  status          text not null default 'upcoming', -- upcoming | due | filed | overdue
  created_at      timestamptz not null default now()
);

-- Append-only audit trail (FR-GOV-04/05, NFR-AUD-01).
create table audit_log (
  id         bigint generated always as identity primary key,
  entity     text not null,
  entity_id  text,
  action     text not null,
  actor      uuid references app_users (id),
  reason     text,
  before     jsonb,
  after      jsonb,
  at         timestamptz not null default now()
);

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table app_users               enable row level security;
alter table country_profiles         enable row level security;
alter table borrowers                enable row level security;
alter table facilities               enable row level security;
alter table collateral               enable row level security;
alter table macro_scenarios          enable row level security;
alter table stage_history            enable row level security;
alter table brpd15_legacy            enable row level security;
alter table ecl_results              enable row level security;
alter table reserve_calc             enable row level security;
alter table cet1_transition          enable row level security;
alter table calc_runs                enable row level security;
alter table overlays                 enable row level security;
alter table model_versions           enable row level security;
alter table validations              enable row level security;
alter table regulatory_submissions   enable row level security;
alter table audit_log                enable row level security;

-- Users see their own row; admins manage all.
create policy app_users_self_read on app_users
  for select using (id = auth.uid() or current_app_role() = 'admin');
create policy app_users_admin_write on app_users
  for all using (current_app_role() = 'admin') with check (current_app_role() = 'admin');

-- Helper: a single read-for-all-authenticated policy applied to data tables.
do $$
declare t text;
begin
  foreach t in array array[
    'country_profiles','borrowers','facilities','collateral','macro_scenarios',
    'stage_history','brpd15_legacy','ecl_results','reserve_calc','cet1_transition',
    'calc_runs','overlays','model_versions','validations','regulatory_submissions','audit_log'
  ]
  loop
    execute format(
      'create policy %I_read on %I for select using (auth.role() = ''authenticated'');',
      t, t
    );
  end loop;
end $$;

-- Write policies (least-privilege; auditor gets read only by omission).
create policy country_profiles_write on country_profiles
  for all using (current_app_role() in ('admin','model_owner'))
  with check (current_app_role() in ('admin','model_owner'));

create policy overlays_write on overlays
  for all using (current_app_role() in ('admin','analyst','model_owner','finance'))
  with check (current_app_role() in ('admin','analyst','model_owner','finance'));

create policy calc_runs_write on calc_runs
  for all using (current_app_role() in ('admin','analyst','finance'))
  with check (current_app_role() in ('admin','analyst','finance'));

create policy model_versions_write on model_versions
  for all using (current_app_role() in ('admin','model_owner'))
  with check (current_app_role() in ('admin','model_owner'));

create policy validations_write on validations
  for all using (current_app_role() in ('admin','validator'))
  with check (current_app_role() in ('admin','validator'));

create policy submissions_write on regulatory_submissions
  for all using (current_app_role() in ('admin','compliance'))
  with check (current_app_role() in ('admin','compliance'));

-- audit_log is insert-only for any authenticated user; never update/delete.
create policy audit_insert on audit_log
  for insert with check (auth.role() = 'authenticated');
