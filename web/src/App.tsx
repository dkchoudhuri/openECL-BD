// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Daipayan Kar Choudhuri

import { Routes, Route } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import Dashboard from './pages/Dashboard';
import EclWorkbench from './pages/EclWorkbench';
import Staging from './pages/Staging';
import DualRun from './pages/DualRun';
import Cet1 from './pages/Cet1';
import Disclosures from './pages/Disclosures';
import Overlays from './pages/Overlays';
import Models from './pages/Models';
import Submissions from './pages/Submissions';
import Audit from './pages/Audit';
import Runs from './pages/Runs';
import Config from './pages/Config';
import Login from './pages/Login';
import { useAuth } from './lib/auth';

export default function App() {
  const { configured, loading, session } = useAuth();

  if (configured && loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 text-sm text-slate-500">
        Loading…
      </div>
    );
  }
  if (configured && !session) return <Login />;

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/staging" element={<Staging />} />
        <Route path="/ecl" element={<EclWorkbench />} />
        <Route path="/dual-run" element={<DualRun />} />
        <Route path="/cet1" element={<Cet1 />} />
        <Route path="/overlays" element={<Overlays />} />
        <Route path="/models" element={<Models />} />
        <Route path="/submissions" element={<Submissions />} />
        <Route path="/audit" element={<Audit />} />
        <Route path="/runs" element={<Runs />} />
        <Route path="/disclosures" element={<Disclosures />} />
        <Route path="/config" element={<Config />} />
      </Routes>
    </AppShell>
  );
}
