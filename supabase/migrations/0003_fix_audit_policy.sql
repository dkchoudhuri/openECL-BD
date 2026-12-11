-- SPDX-License-Identifier: AGPL-3.0-only
-- Copyright (C) 2026 Daipayan Kar Choudhuri

-- =====================================================================
-- 0003 — Make the audit_log insert policy target the authenticated role
-- directly (the 0001 version relied on auth.role(), which is unreliable).
-- Any authenticated user may append; nobody may update/delete (append-only).
-- =====================================================================
drop policy if exists audit_insert on audit_log;
create policy audit_insert on audit_log
  for insert to authenticated with check (true);
