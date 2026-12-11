-- SPDX-License-Identifier: AGPL-3.0-only
-- Copyright (C) 2026 Daipayan Kar Choudhuri

-- =====================================================================
-- 0006 — Overlay maker-checker / row-ownership (closes finding F-02)
--
-- Previously any write-role user could edit/delete ANY overlay, and an approver
-- could approve their own. This tightens overlay writes to:
--   • INSERT  — you create overlays as yourself (created_by = caller).
--   • UPDATE  — you may edit your OWN overlay; finance/admin may act on others'.
--               Approve/reject is finance/admin only AND not on your own overlay
--               (separation of duties).
--   • DELETE  — creator may delete their own draft/submitted overlay; admin any.
-- Other governance tables remain role-scoped by design (shared reference objects).
-- =====================================================================

drop policy if exists overlays_insert on overlays;
drop policy if exists overlays_update on overlays;
drop policy if exists overlays_delete on overlays;

-- Create as yourself; only finance/admin may create already-approved/rejected.
create policy overlays_insert on overlays
  for insert to authenticated
  with check (
    current_app_role() in ('analyst', 'model_owner', 'finance', 'admin')
    and created_by = auth.uid()
    and (coalesce(status, 'draft') not in ('approved', 'rejected')
         or current_app_role() in ('finance', 'admin'))
  );

-- Edit your own; finance/admin may act on any. Approve/reject = finance/admin
-- and never on your own overlay (maker ≠ checker).
create policy overlays_update on overlays
  for update to authenticated
  using (
    created_by = auth.uid()
    or current_app_role() in ('finance', 'admin')
  )
  with check (
    (created_by = auth.uid() or current_app_role() in ('finance', 'admin'))
    and (status not in ('approved', 'rejected')
         or (current_app_role() in ('finance', 'admin') and created_by <> auth.uid()))
  );

-- Creator deletes own draft/submitted; admin deletes any.
create policy overlays_delete on overlays
  for delete to authenticated
  using (
    (created_by = auth.uid() and status in ('draft', 'submitted'))
    or current_app_role() = 'admin'
  );
