'use client';

import { useEffect, useState } from 'react';
import { ErrorState } from '@/components/ui/ErrorState';
import { SkeletonTable } from '@/components/ui/LoadingState';

interface TraderSettings {
  displayName: string;
  bio: string;
  signalsPublic: boolean;
}

export default function TraderSettingsPage() {
  const [settings, setSettings] = useState<TraderSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  async function fetchSettings() {
    try {
      setLoading(true);
      const res = await fetch('/api/users?me=true');
      if (!res.ok) throw new Error('Failed to load settings');
      const data = await res.json();
      setSettings({
        displayName: data.user?.name || '',
        bio: data.trader?.bio || '',
        signalsPublic: true,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load settings');
    } finally {
      setLoading(false);
    }
  }

  async function saveSettings() {
    if (!settings) return;
    setSaving(true);
    setTimeout(() => setSaving(false), 600);
  }

  if (loading) return <SkeletonTable rows={3} />;
  if (error) return <ErrorState title="Error" description={error} onRetry={fetchSettings} />;
  if (!settings) return null;

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-3xl font-bold text-white">Trader Settings</h1>
        <p className="text-slate-400 mt-2">Manage profile and signal visibility</p>
      </div>

      <div className="bg-slate-800 rounded-lg p-6 border border-slate-700 space-y-5">
        <label className="block">
          <span className="text-slate-300">Display Name</span>
          <input
            type="text"
            value={settings.displayName}
            onChange={(e) => setSettings({ ...settings, displayName: e.target.value })}
            className="mt-2 w-full px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white"
          />
        </label>

        <label className="block">
          <span className="text-slate-300">Bio</span>
          <textarea
            rows={4}
            value={settings.bio}
            onChange={(e) => setSettings({ ...settings, bio: e.target.value })}
            className="mt-2 w-full px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white"
          />
        </label>

        <label className="flex items-center justify-between">
          <span className="text-slate-300">Public Signals Feed</span>
          <input
            type="checkbox"
            checked={settings.signalsPublic}
            onChange={(e) => setSettings({ ...settings, signalsPublic: e.target.checked })}
            className="w-5 h-5"
          />
        </label>
      </div>

      <button
        onClick={saveSettings}
        disabled={saving}
        className="px-5 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold disabled:opacity-60"
      >
        {saving ? 'Saving...' : 'Save Settings'}
      </button>
    </div>
  );
}
