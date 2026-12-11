// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

/** Formatting helpers for BDT amounts and ratios across the portal. */

const crore = 10_000_000;
const lakh = 100_000;

/** Compact BDT using the South-Asian crore/lakh convention. */
export function bdt(value: number): string {
  if (Math.abs(value) >= crore) return `৳${(value / crore).toFixed(2)} Cr`;
  if (Math.abs(value) >= lakh) return `৳${(value / lakh).toFixed(2)} L`;
  return `৳${Math.round(value).toLocaleString('en-IN')}`;
}

/** Full BDT with thousands separators. */
export function bdtFull(value: number): string {
  return `৳${Math.round(value).toLocaleString('en-IN')}`;
}

export function pct(value: number, digits = 2): string {
  return `${(value * 100).toFixed(digits)}%`;
}
