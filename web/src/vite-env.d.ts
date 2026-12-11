// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /** Public repository of the code this instance runs (AGPL-3.0 §13). */
  readonly VITE_SOURCE_URL?: string;
  /** Demo deployments only: pre-fills the shared demo password on the login screen. */
  readonly VITE_DEMO_PASSWORD?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
