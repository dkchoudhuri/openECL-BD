// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import type { ReactNode } from 'react';

/** Reusable presentational primitives for the portal. */

export function Card({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-xl border border-slate-200 bg-white shadow-card ${className}`}>
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
      <div>
        <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
        {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Stat({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: 'brand' | 'amber' | 'rose' | 'slate';
}) {
  const ring =
    accent === 'brand' ? 'text-brand-600' :
    accent === 'amber' ? 'text-stage2' :
    accent === 'rose' ? 'text-stage3' : 'text-slate-800';
  return (
    <Card className="px-5 py-4">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-semibold tnum ${ring}`}>{value}</p>
      {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
    </Card>
  );
}

export function StageBadge({ stage }: { stage: 1 | 2 | 3 }) {
  const map = {
    1: 'bg-brand-50 text-brand-700 ring-brand-200',
    2: 'bg-amber-50 text-amber-700 ring-amber-200',
    3: 'bg-rose-50 text-rose-700 ring-rose-200',
  } as const;
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${map[stage]}`}>
      Stage {stage}
    </span>
  );
}
