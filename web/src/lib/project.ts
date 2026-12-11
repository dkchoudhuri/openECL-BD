// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

/** Project identity, shown in the UI. */
export const PROJECT_NAME = 'openECL-BD';
export const PROJECT_VERSION = '0.1.0';

/**
 * Where users of a running instance can get its Corresponding Source.
 *
 * AGPL-3.0 §13: if you modify this program and let people use it over a network,
 * you must offer those users the source of YOUR modified version. If you run a
 * fork, set VITE_SOURCE_URL to your fork's public repository.
 */
export const SOURCE_URL: string =
  import.meta.env.VITE_SOURCE_URL ?? 'https://github.com/dkchoudhuri/openECL-BD';

/** Optional: pre-fill the demo password on the login screen (demo deployments only). */
export const DEMO_PASSWORD: string = import.meta.env.VITE_DEMO_PASSWORD ?? '';
