// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import { useState } from 'react';
import { useAuth } from '../lib/auth';
import { DEMO_PASSWORD, PROJECT_NAME, SOURCE_URL } from '../lib/project';

// Demo role accounts created by `npm run db:users`.
const DEMO_ACCOUNTS = [
  { email: 'analyst@ecl.demo', label: 'Credit Risk Analyst' },
  { email: 'finance@ecl.demo', label: 'Finance Controller' },
  { email: 'validator@ecl.demo', label: 'Model Validator' },
  { email: 'auditor@ecl.demo', label: 'Auditor (read-only)' },
  { email: 'admin@ecl.demo', label: 'IT Admin' },
];

export default function Login() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('analyst@ecl.demo');
  const [password, setPassword] = useState(DEMO_PASSWORD);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await signIn(email, password);
    if (error) setError(error);
    setBusy(false);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-8">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600 text-lg font-bold text-white">
            E
          </div>
          <h1 className="mt-3 text-lg font-semibold text-slate-800">{PROJECT_NAME}</h1>
          <p className="text-xs text-slate-500">Open-source IFRS 9 ECL engine · Bangladesh country profile</p>
        </div>

        <form onSubmit={submit} className="rounded-xl border border-slate-200 bg-white p-6 shadow-card">
          <label className="block text-xs font-medium text-slate-600">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            autoComplete="username"
          />
          <label className="mt-4 block text-xs font-medium text-slate-600">Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            autoComplete="current-password"
          />
          {error && <p className="mt-3 rounded-md bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className="mt-5 w-full rounded-lg bg-brand-600 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
          >
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <div className="mt-5 rounded-xl border border-slate-200 bg-white/60 p-4">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Demo accounts{DEMO_PASSWORD ? ` · password ${DEMO_PASSWORD}` : ''}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {DEMO_ACCOUNTS.map((a) => (
              <button
                key={a.email}
                onClick={() => { setEmail(a.email); if (DEMO_PASSWORD) setPassword(DEMO_PASSWORD); }}
                className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-600 transition hover:border-brand-300 hover:text-brand-700"
              >
                {a.label}
              </button>
            ))}
          </div>
        </div>

        <p className="mt-5 text-center text-[11px] leading-relaxed text-slate-400">
          Synthetic, illustrative data. Not accounting, audit or regulatory advice, and not affiliated with or
          endorsed by Bangladesh Bank or the IFRS Foundation. Provided without warranty under the{' '}
          <a href={SOURCE_URL} target="_blank" rel="noreferrer" className="underline hover:text-slate-600">
            GNU AGPL-3.0 · source code
          </a>
          .
        </p>
      </div>
    </div>
  );
}
