// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import { Client, type ClientConfig } from 'pg';

/**
 * Build a pg Client from DATABASE_URL, parsing the URI manually so that
 * passwords containing unencoded special characters (@ : / # ? etc.) don't
 * break Node's strict URL parser. SSL is enabled for Supabase.
 */
export function createDbClient(): Client {
  const raw = (process.env.DATABASE_URL ?? '').trim();
  if (!raw) {
    console.error('✖ DATABASE_URL is not set. Copy .env.example → .env and fill it in.');
    process.exit(1);
  }

  const config = parseConnectionString(raw);
  return new Client(config);
}

function parseConnectionString(raw: string): ClientConfig {
  const schemeMatch = raw.match(/^postgres(?:ql)?:\/\//i);
  if (!schemeMatch) {
    // Not a URI — let pg try as-is.
    return { connectionString: raw, ssl: { rejectUnauthorized: false } };
  }
  const rest = raw.slice(schemeMatch[0].length);

  // Split userinfo from host on the LAST '@' (passwords rarely contain '@').
  const at = rest.lastIndexOf('@');
  const userinfo = rest.slice(0, at);
  const hostpart = rest.slice(at + 1);

  // userinfo = user[:password] — password may itself contain ':'.
  const colon = userinfo.indexOf(':');
  const user = colon === -1 ? userinfo : userinfo.slice(0, colon);
  const password = colon === -1 ? undefined : userinfo.slice(colon + 1);

  // hostpart = host[:port][/database][?query]
  const slash = hostpart.indexOf('/');
  const hostPort = slash === -1 ? hostpart : hostpart.slice(0, slash);
  const afterSlash = slash === -1 ? '' : hostpart.slice(slash + 1);
  const [dbPart, query = ''] = afterSlash.split('?');
  const database = dbPart || 'postgres';

  const portColon = hostPort.lastIndexOf(':');
  const host = portColon === -1 ? hostPort : hostPort.slice(0, portColon);
  const port = portColon === -1 ? 5432 : Number(hostPort.slice(portColon + 1));

  // SSL for hosted databases; off for a local stack (`npx supabase start` has no SSL)
  // or when the URI says sslmode=disable.
  const sslDisabled = LOCAL_HOSTS.has(host) || /(^|&)sslmode=disable(&|$)/i.test(query);

  // Pass user/password through as-is: Supabase displays the password raw in the
  // URI, so it is not percent-encoded and must not be decoded.
  return {
    host,
    port,
    user,
    password,
    database,
    ssl: sslDisabled ? false : { rejectUnauthorized: false },
  };
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]', 'host.docker.internal']);
