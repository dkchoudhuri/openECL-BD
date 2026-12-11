// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

/**
 * @ecl/core-engine — jurisdiction-agnostic IFRS 9 ECL calculation engine.
 *
 * The same code runs client-side (instant analyst what-if) and inside a Supabase
 * Edge Function (authoritative, versioned, audited runs). All country specifics
 * arrive via a {@link CountryProfile}; see SRS §3.1.
 */
export * from './types.js';
export * from './staging.js';
export * from './ecl.js';
export * from './dualRun.js';
export * from './cet1.js';
export * from './stats.js';
export * from './vasicek.js';
export * from './logistic.js';
export * from './lgd.js';
export * from './ccf.js';
export * from './explain.js';
export * from './run.js';
export { BANGLADESH_PROFILE } from './profiles/bangladesh.js';
