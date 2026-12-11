# Security policy

## Reporting a vulnerability

**Please don't open a public issue for security problems.**

Report privately, either through GitHub's **"Report a vulnerability"** button on the
repository's Security tab (preferred), or by email to **dkchoudhuri@outlook.com** with
"openECL-BD security" in the subject.

Please include the affected version or commit, steps to reproduce, and the impact you
see. You'll get an acknowledgement within 5 working days. Fixes are coordinated with you
before public disclosure, and reporters are credited unless they prefer otherwise.

## Supported versions

Only the latest release on the `main` branch receives security fixes while the project is
in `0.x`.

## Scope

In scope: the engine, web app, SQL migrations and row-level-security policies, the
`calc-run` Edge Function and the scripts in this repository.

Out of scope: third-party services (Supabase, Netlify), your own deployment's
configuration, and the demo accounts' publicly documented passwords.

## Hardening notes for deployers

- Row-level security is the real access control — the UI only mirrors it. Keep RLS
  enabled on every table and add a grant **and** a policy for any new table.
- Never ship the Supabase `service_role` key to the browser; it belongs only in the
  `calc-run` Edge Function's environment.
- Don't seed the demo accounts (`npm run db:users`) into an environment holding real
  data, and leave `VITE_DEMO_PASSWORD` empty for non-demo deployments.
- Serve the web app with the security headers in `web/public/_headers` (or your host's
  equivalent).
