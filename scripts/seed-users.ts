// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

/**
 * Seeds demo users — one per role — directly into Supabase Auth via SQL, and
 * links each to an app_users row carrying its role. Re-runnable: existing demo
 * users are deleted (cascading to identities + app_users) and recreated.
 *
 * Login works immediately (email pre-confirmed). For demo use only.
 *
 * Usage:  DATABASE_URL=postgres://... npm run db:users
 *
 * Password: DEMO_USER_PASSWORD from .env if set, otherwise a random password is
 * generated and printed once. Never reuse a demo password on a real deployment.
 */
import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { createDbClient } from './db.js';

const PASSWORD = process.env.DEMO_USER_PASSWORD?.trim() || `Demo-${randomBytes(9).toString('base64url')}`;

const USERS: { email: string; role: string; name: string }[] = [
  { email: 'analyst@ecl.demo', role: 'analyst', name: 'Asha Analyst (Credit Risk)' },
  { email: 'finance@ecl.demo', role: 'finance', name: 'Faisal Finance (Controller)' },
  { email: 'modeler@ecl.demo', role: 'model_owner', name: 'Mou Modeller (Quant)' },
  { email: 'validator@ecl.demo', role: 'validator', name: 'Vikram Validator (Independent)' },
  { email: 'compliance@ecl.demo', role: 'compliance', name: 'Camelia Compliance (Reporting)' },
  { email: 'auditor@ecl.demo', role: 'auditor', name: 'Arif Auditor (Read-only)' },
  { email: 'admin@ecl.demo', role: 'admin', name: 'Ada Admin (IT)' },
];

async function main() {
  const client = createDbClient();
  await client.connect();
  console.log('• Connected to database');

  try {
    await client.query('create extension if not exists pgcrypto with schema extensions');
    await client.query('begin');

    const emails = USERS.map((u) => u.email);
    await client.query('delete from auth.users where email = any($1)', [emails]);

    for (const u of USERS) {
      const res = await client.query(
        `insert into auth.users
           (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
            created_at, updated_at, raw_app_meta_data, raw_user_meta_data,
            confirmation_token, recovery_token, email_change, email_change_token_new,
            email_change_token_current, phone_change, phone_change_token, reauthentication_token)
         values
           (gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
            $1, extensions.crypt($2, extensions.gen_salt('bf')), now(),
            now(), now(), '{"provider":"email","providers":["email"]}'::jsonb,
            jsonb_build_object('full_name', $3::text),
            '', '', '', '', '', '', '', '')
         returning id`,
        [u.email, PASSWORD, u.name],
      );
      const id: string = res.rows[0].id;

      await client.query(
        `insert into auth.identities
           (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
         values
           ($1::text, $1::uuid, jsonb_build_object('sub', $1::text, 'email', $2::text, 'email_verified', true),
            'email', now(), now(), now())`,
        [id, u.email],
      );

      await client.query(
        `insert into app_users (id, email, full_name, role)
         values ($1, $2, $3, $4::app_role)
         on conflict (id) do update set role = excluded.role, full_name = excluded.full_name`,
        [id, u.email, u.name, u.role],
      );
      console.log(`  · ${u.email.padEnd(22)} → ${u.role}`);
    }

    await client.query('commit');
    console.log(`✔ Seeded ${USERS.length} demo users (password for all: ${PASSWORD})`);
  } catch (err) {
    await client.query('rollback');
    throw err;
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('✖ User seed failed:', err.message);
  process.exit(1);
});
