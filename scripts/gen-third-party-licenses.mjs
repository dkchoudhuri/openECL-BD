// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

// Regenerates THIRD_PARTY_LICENSES.md from package-lock.json.
// Run after any dependency change:  node scripts/gen-third-party-licenses.mjs
//
// Runtime = lockfile packages not marked `dev` (shipped in the web app's bundle);
// everything else is a development/build tool. One row per package name + version.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lock = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8'));

function licenceOf(pkg) {
  let l = pkg.license ?? pkg.licenses;
  if (Array.isArray(l)) l = l.map((x) => (typeof x === 'string' ? x : x.type)).join(' OR ');
  if (l && typeof l === 'object') l = l.type;
  return l || 'UNKNOWN';
}

const runtime = new Map();
const dev = new Map();
for (const [p, pkg] of Object.entries(lock.packages)) {
  if (!p.includes('node_modules/') || pkg.link) continue; // root and workspace links
  const name = p.slice(p.lastIndexOf('node_modules/') + 'node_modules/'.length);
  const row = { name, version: pkg.version, licence: licenceOf(pkg) };
  (pkg.dev ? dev : runtime).set(`${name}@${pkg.version}`, row);
}

const sortRows = (m) =>
  [...m.values()].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : a.version < b.version ? -1 : 1));

function tally(rows) {
  const counts = new Map();
  for (const r of rows) counts.set(r.licence, (counts.get(r.licence) ?? 0) + 1);
  return [...counts]
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .map(([l, n]) => `${l} (${n})`)
    .join(', ');
}

const rt = sortRows(runtime);
const dv = sortRows(dev);
const has = (rows, name) => rows.some((r) => r.name === name);
const table = (rows) =>
  ['| Package | Version | Licence |', '|---|---|---|', ...rows.map((r) => `| ${r.name} | ${r.version} | ${r.licence} |`)].join('\n');

const unknown = [...rt, ...dv].filter((r) => r.licence === 'UNKNOWN');
if (unknown.length) {
  console.error('✖ Packages without a declared licence — check them by hand:');
  for (const r of unknown) console.error(`  ${r.name}@${r.version}`);
  process.exit(1);
}

const notes = [
  has(dv, 'lightningcss') &&
    '- `lightningcss` (MPL-2.0) is a CSS build tool used by Vite; it is not shipped in the built app.\n' +
      '  MPL-2.0 is a file-level copyleft licence compatible with AGPL-3.0.',
  has(dv, 'caniuse-lite') &&
    '- `caniuse-lite` (CC-BY-4.0) is browser-support data used at build time; attribution: Alexis\n' +
      '  Deveria and contributors, https://caniuse.com.',
  has(dv, 'xlsx') && '- `xlsx` (SheetJS Community Edition, Apache-2.0) is used only to read the seed workbook.',
].filter(Boolean);

const out = `# Third-party licences

openECL-BD is licensed under the [GNU AGPL-3.0](LICENSE). It depends on the open-source
packages below, each under its own licence. All are compatible with AGPL-3.0.

Generated from \`package-lock.json\` by \`node scripts/gen-third-party-licenses.mjs\` (run
\`npm install\` first, then regenerate when dependencies change). Licence identifiers are as
declared by each package; consult each package for its full licence text and copyright notices.

## Summary

- **Runtime** (dependencies of the web app, shipped to users in its bundle):
  ${rt.length} packages — ${tally(rt)}.
- **Development and build tools** (not distributed in the built app): ${dv.length} packages —
  ${tally(dv)}.
- The \`calc-run\` Edge Function additionally imports \`@supabase/supabase-js\` (MIT) from esm.sh at
  deploy time.
${notes.length ? `\nNotes:\n\n${notes.join('\n')}\n` : ''}
## Runtime packages

${table(rt)}

## Development and build tools

${table(dv)}
`;

fs.writeFileSync(path.join(root, 'THIRD_PARTY_LICENSES.md'), out);
console.log(`✔ THIRD_PARTY_LICENSES.md: ${rt.length} runtime, ${dv.length} development packages`);
console.log(`  runtime: ${tally(rt)}`);
console.log(`  development: ${tally(dv)}`);
