// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import { useState, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { isSupabaseConfigured } from '../lib/supabase';
import { useAuth, type AppRole } from '../lib/auth';
import { PROJECT_NAME, PROJECT_VERSION, SOURCE_URL } from '../lib/project';

type NavItem = { to: string; label: string; uc?: string; roles?: AppRole[] };

/** Navigation maps to the SRS §8.1 user-interface set and use cases.
 *  `roles` (when present) restricts visibility; auditor & admin see everything. */
const nav: { group: string; items: NavItem[] }[] = [
  {
    group: 'Analysis',
    items: [
      { to: '/', label: 'Portfolio dashboard' },
      { to: '/staging', label: 'Staging & exceptions', uc: 'UC-02', roles: ['analyst', 'model_owner'] },
      { to: '/ecl', label: 'ECL what-if workbench', uc: 'UC-01', roles: ['analyst', 'model_owner'] },
      { to: '/dual-run', label: 'Dual-run & reserve', roles: ['analyst', 'finance'] },
      { to: '/cet1', label: 'CET1 transition', uc: 'UC-10', roles: ['finance'] },
    ],
  },
  {
    group: 'Governance',
    items: [
      { to: '/runs', label: 'Calculation runs', uc: 'UC-12', roles: ['finance', 'analyst'] },
      { to: '/overlays', label: 'Overlays / PMA', uc: 'UC-07', roles: ['analyst', 'model_owner', 'finance'] },
      { to: '/models', label: 'Models & validation', uc: 'UC-03', roles: ['model_owner', 'validator'] },
      { to: '/submissions', label: 'Submission calendar', uc: 'UC-06', roles: ['compliance'] },
      { to: '/audit', label: 'Audit trail', uc: 'UC-12', roles: ['compliance', 'validator'] },
    ],
  },
  {
    group: 'Reporting & admin',
    items: [
      { to: '/disclosures', label: 'Disclosures (IFRS 7)', roles: ['compliance', 'finance'] },
      { to: '/config', label: 'Country configuration', uc: 'UC-04', roles: ['model_owner'] },
    ],
  },
];

/** Auditor and admin see all items; otherwise the item's role list governs. */
function canSee(item: NavItem, role: AppRole | null): boolean {
  if (!item.roles) return true;
  if (role === 'admin' || role === 'auditor') return true;
  return role ? item.roles.includes(role) : true;
}

const ROLE_LABELS: Record<AppRole, string> = {
  analyst: 'Credit Risk Analyst',
  finance: 'Finance Controller',
  model_owner: 'Model Owner',
  validator: 'Model Validator',
  compliance: 'Compliance Officer',
  auditor: 'Auditor',
  admin: 'Administrator',
};

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white">E</div>
      <div className="leading-tight">
        <p className="text-sm font-semibold text-slate-800">{PROJECT_NAME}</p>
        <p className="text-[11px] text-slate-500">IFRS 9 ECL · Bangladesh</p>
      </div>
    </div>
  );
}

/** AGPL-3.0 §13: offer every network user the source of the running version. */
function SourceNotice() {
  return (
    <div className="border-t border-slate-100 px-5 py-3 text-[11px] leading-relaxed text-slate-400">
      v{PROJECT_VERSION} · Free software under the GNU AGPL-3.0 ·{' '}
      <a href={SOURCE_URL} target="_blank" rel="noreferrer" className="underline hover:text-slate-600">
        Source code
      </a>
      <br />
      No warranty. Not regulatory advice.
    </div>
  );
}

function NavList({ role, onNavigate }: { role: AppRole | null; onNavigate?: () => void }) {
  const groups = nav
    .map((g) => ({ ...g, items: g.items.filter((i) => canSee(i, role)) }))
    .filter((g) => g.items.length > 0);
  return (
    <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-2">
      {groups.map((g) => (
        <div key={g.group}>
          <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">{g.group}</p>
          <div className="space-y-0.5">
            {g.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `flex items-center justify-between rounded-lg px-3 py-2 text-sm transition ${
                    isActive ? 'bg-brand-50 font-medium text-brand-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`
                }
              >
                <span>{item.label}</span>
                {item.uc && <span className="text-[10px] text-slate-400">{item.uc}</span>}
              </NavLink>
            ))}
          </div>
        </div>
      ))}
    </nav>
  );
}

function SyntheticBanner() {
  return (
    <div className="flex items-center justify-center gap-2 bg-amber-500/95 px-3 py-1 text-center text-[10px] font-semibold leading-tight tracking-wide text-amber-950 sm:py-1.5 sm:text-xs">
      <span className="hidden h-1.5 w-1.5 rounded-full bg-amber-900 sm:inline-block" />
      <span>SYNTHETIC · ILLUSTRATIVE DATA · NOT FOR REGULATORY SUBMISSION</span>
      <span className="hidden h-1.5 w-1.5 rounded-full bg-amber-900 sm:inline-block" />
    </div>
  );
}

function initialsOf(name: string): string {
  return name
    .replace(/\(.*?\)/g, '')
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'U';
}

function ProfileMenu({
  fullName, email, role, onSignOut,
}: { fullName: string | null; email: string | null; role: AppRole | null; onSignOut: () => void }) {
  const [open, setOpen] = useState(false);
  const display = fullName ?? email ?? 'Account';
  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-full border border-slate-200 py-1 pl-1 pr-2 transition hover:bg-slate-50"
        aria-label="Account menu"
        aria-expanded={open}
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-600 text-[11px] font-semibold text-white">
          {initialsOf(display)}
        </span>
        <span className="hidden text-right leading-tight sm:block">
          <span className="block text-xs font-medium text-slate-700">{display}</span>
          <span className="block text-[11px] text-slate-400">{role ? ROLE_LABELS[role] : 'No role'}</span>
        </span>
        <svg className="hidden h-4 w-4 text-slate-400 sm:block" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polyline points="6 9 12 15 18 9" /></svg>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} aria-hidden />
          <div className="absolute right-0 top-full z-50 mt-2 w-60 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
            <div className="border-b border-slate-100 px-4 py-3">
              <p className="text-sm font-medium text-slate-800">{display}</p>
              {email && <p className="truncate text-xs text-slate-500">{email}</p>}
              <p className="mt-1 inline-block rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700">
                {role ? ROLE_LABELS[role] : 'No role'}
              </p>
            </div>
            <button
              onClick={() => { setOpen(false); onSignOut(); }}
              className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-slate-700 transition hover:bg-slate-50"
            >
              <svg className="h-4 w-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></svg>
              Sign out
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function MenuIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" />
    </svg>
  );
}
function CloseIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <line x1="6" y1="6" x2="18" y2="18" /><line x1="18" y1="6" x2="6" y2="18" />
    </svg>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { role, email, fullName, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col">
      <SyntheticBanner />
      <div className="flex flex-1">
        {/* Desktop sidebar */}
        <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:flex lg:flex-col">
          <div className="px-5 py-5"><Brand /></div>
          <NavList role={role} />
          <SourceNotice />
        </aside>

        {/* Mobile drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className="absolute inset-0 bg-slate-900/40" onClick={() => setMobileOpen(false)} aria-hidden />
            <aside className="absolute left-0 top-0 flex h-full w-72 max-w-[85%] flex-col bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <Brand />
                <button onClick={() => setMobileOpen(false)} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100" aria-label="Close menu">
                  <CloseIcon />
                </button>
              </div>
              <NavList role={role} onNavigate={() => setMobileOpen(false)} />
              {email && (
                <div className="border-t border-slate-100 px-5 py-3">
                  <p className="text-xs font-medium text-slate-700">{fullName ?? email}</p>
                  <p className="text-[11px] text-slate-400">{role ? ROLE_LABELS[role] : 'No role'}</p>
                  <button onClick={() => void signOut()} className="mt-2 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-50">
                    Sign out
                  </button>
                </div>
              )}
              <SourceNotice />
            </aside>
          </div>
        )}

        {/* Main column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-1 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <MenuIcon />
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-sm font-semibold text-slate-800 sm:text-base">
                <span className="lg:hidden">{PROJECT_NAME}</span>
                <span className="hidden lg:inline">Expected Credit Loss — Management &amp; Reporting</span>
              </h1>
              <p className="hidden truncate text-xs text-slate-500 sm:block">Bangladesh country profile · BRPD-1 Circular No. 06</p>
            </div>
            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <span
                className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset md:inline-flex ${
                  isSupabaseConfigured ? 'bg-brand-50 text-brand-700 ring-brand-200' : 'bg-slate-100 text-slate-600 ring-slate-200'
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${isSupabaseConfigured ? 'bg-brand-500' : 'bg-slate-400'}`} />
                {isSupabaseConfigured ? 'Supabase connected' : 'Demo mode'}
              </span>
              {isSupabaseConfigured && (
                <ProfileMenu fullName={fullName} email={email} role={role} onSignOut={() => void signOut()} />
              )}
            </div>
          </header>
          <main className="flex-1 overflow-y-auto bg-slate-50 px-4 py-5 sm:px-6 sm:py-6">{children}</main>
        </div>
      </div>
    </div>
  );
}
