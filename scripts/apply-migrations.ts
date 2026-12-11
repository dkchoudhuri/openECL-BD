// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

/**
 * Applies SQL files in supabase/migrations (in filename order) exactly once each,
 * tracked in a public._migrations table. Each file runs in its own transaction.
 *
 * Usage:  DATABASE_URL=postgres://... npm run db:setup
 */
import 'dotenv/config';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createDbClient } from './db.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(__dirname, '..', 'supabase', 'migrations');

async function main() {
  const files = readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  if (files.length === 0) {
    console.error('✖ No .sql files found in', migrationsDir);
    process.exit(1);
  }

  const client = createDbClient();
  await client.connect();
  console.log('• Connected to database');

  try {
    await client.query(
      `create table if not exists public._migrations (
         name text primary key,
         applied_at timestamptz not null default now()
       )`,
    );
    const applied = new Set(
      (await client.query('select name from public._migrations')).rows.map((r) => r.name),
    );

    // A local stack started with `npx supabase start` applies supabase/migrations itself
    // and records versions (the numeric filename prefix) in supabase_migrations.schema_migrations.
    // Treat those as applied too, so the two paths never run a file twice.
    const cliApplied = new Set<string>();
    const hasCliTable = (
      await client.query(`select to_regclass('supabase_migrations.schema_migrations') is not null as ok`)
    ).rows[0].ok;
    if (hasCliTable) {
      for (const r of (await client.query('select version from supabase_migrations.schema_migrations')).rows) {
        cliApplied.add(String(r.version));
      }
    }

    for (const file of files) {
      if (applied.has(file)) {
        console.log(`• Skipping ${file} (already applied)`);
        continue;
      }
      const version = file.match(/^(\d+)_/)?.[1];
      if (version && cliApplied.has(version)) {
        await client.query('insert into public._migrations (name) values ($1) on conflict do nothing', [file]);
        console.log(`• Skipping ${file} (applied by the Supabase CLI)`);
        continue;
      }
      const sql = readFileSync(join(migrationsDir, file), 'utf8');
      process.stdout.write(`• Applying ${file} ... `);
      await client.query('begin');
      try {
        await client.query(sql);
        await client.query('insert into public._migrations (name) values ($1)', [file]);
        await client.query('commit');
        console.log('done');
      } catch (err) {
        await client.query('rollback');
        throw err;
      }
    }
    console.log('✔ Migrations up to date');
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('✖ Migration failed:', err.message);
  process.exit(1);
});
