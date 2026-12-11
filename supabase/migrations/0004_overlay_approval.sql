-- SPDX-License-Identifier: AGPL-3.0-only
-- Copyright (C) 2026 Daipayan Kar Choudhuri

-- =====================================================================
-- 0004 — Enforce overlay approval at the database (not just the UI)
--
-- Finding: any write-role user could PATCH an overlay's status to 'approved'
-- via the API, bypassing the finance/Board approval step. This splits the
-- single FOR ALL policy and adds a WITH CHECK so that only finance/admin may
-- create or move an overlay into an 'approved'/'rejected' state. Other write
-- roles may still create drafts and submit, but cannot self-approve.
-- =====================================================================

drop policy if exists overlays_write on overlays;

-- Create: write roles may insert, but only finance/admin may insert as approved/rejected.
create policy overlays_insert on overlays
  for insert to authenticated
  with check (
    current_app_role() in ('analyst', 'model_owner', 'finance', 'admin')
    and (coalesce(status, 'draft') not in ('approved', 'rejected')
         or current_app_role() in ('finance', 'admin'))
  );

-- Update: write roles may edit, but only finance/admin may set approved/rejected.
create policy overlays_update on overlays
  for update to authenticated
  using (current_app_role() in ('analyst', 'model_owner', 'finance', 'admin'))
  with check (
    current_app_role() in ('analyst', 'model_owner', 'finance', 'admin')
    and (status not in ('approved', 'rejected')
         or current_app_role() in ('finance', 'admin'))
  );

-- Delete: unchanged (write roles).
create policy overlays_delete on overlays
  for delete to authenticated
  using (current_app_role() in ('analyst', 'model_owner', 'finance', 'admin'));
