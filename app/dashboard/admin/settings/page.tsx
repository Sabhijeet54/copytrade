'use client';

import { useState } from 'react';
import { ChangeOwnPasswordForm } from '@/components/admin/ChangeOwnPasswordForm';

export default function AdminSettingsPage() {
  const [enableSignups, setEnableSignups] = useState(true);
  const [maintenanceMode, setMaintenanceMode] = useState(false);

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-3xl font-bold text-white">Admin Settings</h1>
        <p className="text-slate-400 mt-2">Platform-level operational controls</p>
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-lg p-6 space-y-4">
        <div>
          <h2 className="text-xl font-semibold text-white">Change Admin Password</h2>
          <p className="text-sm text-slate-400 mt-1">Change your admin password any time. You need the current password.</p>
        </div>
        <ChangeOwnPasswordForm />
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-lg p-6 space-y-5">
        <label className="flex items-center justify-between">
          <span className="text-slate-300">Enable New User Signups</span>
          <input type="checkbox" checked={enableSignups} onChange={(e) => setEnableSignups(e.target.checked)} className="w-5 h-5" />
        </label>

        <label className="flex items-center justify-between">
          <span className="text-slate-300">Maintenance Mode</span>
          <input type="checkbox" checked={maintenanceMode} onChange={(e) => setMaintenanceMode(e.target.checked)} className="w-5 h-5" />
        </label>

        <button className="px-5 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold">
          Save Settings
        </button>
      </div>
    </div>
  );
}
