// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

// Vendors the compiled core-engine into the calc-run Edge Function so Deno can
// import it locally at deploy time. Run before `supabase functions deploy calc-run`.
//   npm run build:engine && npm run edge:prepare
import { cpSync, existsSync, rmSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'packages', 'core-engine', 'dist');
const dest = join(root, 'supabase', 'functions', 'calc-run', '_engine');

if (!existsSync(dist)) {
  console.error('✖ Engine dist not found. Run `npm run build:engine` first.');
  process.exit(1);
}
rmSync(dest, { recursive: true, force: true });
mkdirSync(dest, { recursive: true });
cpSync(dist, dest, { recursive: true });
console.log('✔ Vendored engine →', dest);
