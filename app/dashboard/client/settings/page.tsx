'use client';

import { useEffect, useState } from 'react';
import { Settings, Shield, Wallet } from 'lucide-react';
import { ErrorState } from '@/components/ui/ErrorState';
import { SkeletonTable } from '@/components/ui/LoadingState';

interface SettingsData {
  autoCopyEnabled: boolean;
  capitalAllocation: number;
  maxTradeAmount: number;
  maxDailyLoss: number;
  portfolioValue: number;
}

export default function ClientSettingsPage() {
  const [data, setData] = useState<SettingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  async function fetchSettings() {
    try {
      setLoading(true);
      setError(null);

      const [settingsRes, meRes] = await Promise.all([
        fetch('/api/client-settings', { cache: 'no-store' }),
        fetch('/api/users?me=true', { cache: 'no-store' }),
      ]);

      if (!settingsRes.ok || !meRes.ok) throw new Error('Failed to load settings');

      const settingsData = await settingsRes.json();
      const meData = await meRes.json();

      setData({
        autoCopyEnabled: settingsData.settings?.autoCopyEnabled ?? false,
        capitalAllocation: settingsData.settings?.capitalAllocation ?? 100,
        maxTradeAmount: settingsData.settings?.maxTradeAmount ?? 0,
        maxDailyLoss: settingsData.settings?.maxDailyLoss ?? 0,
        portfolioValue: meData.client?.portfolioValue || 0,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load settings');
    } finally {
      setLoading(false);
    }
  }

  async function saveSettings() {
    if (!data) return;

    try {
      setSaving(true);
      const res = await fetch('/api/client-settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          autoCopyEnabled: data.autoCopyEnabled,
          capitalAllocation: data.capitalAllocation,
          maxTradeAmount: data.maxTradeAmount,
          maxDailyLoss: data.maxDailyLoss,
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || 'Failed to save settings');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <SkeletonTable rows={4} />;
  if (error) return <ErrorState title="Error" description={error} onRetry={fetchSettings} />;
  if (!data) {
    return <ErrorState title="No data available" description="No data available" onRetry={fetchSettings} />;
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-3xl font-bold text-white">Client Settings</h1>
        <p className="text-slate-400 mt-2">Auto copy and risk controls</p>
      </div>

      <div className="bg-slate-800 rounded-lg p-6 border border-slate-700 space-y-6">
        <div className="flex items-center gap-3 text-white font-semibold">
          <Shield className="w-5 h-5 text-blue-400" />
          Auto Copy Controls
        </div>

        <label className="flex items-center justify-between">
          <span className="text-slate-300">Auto Copy</span>
          <input
            type="checkbox"
            checked={data.autoCopyEnabled}
            onChange={(e) => setData({ ...data, autoCopyEnabled: e.target.checked })}
            className="w-5 h-5"
          />
        </label>

        <label className="block">
          <span className="text-slate-300">Maximum Trade Amount (₹)</span>
          <input
            type="number"
            min={0}
            value={data.maxTradeAmount}
            onChange={(e) => setData({ ...data, maxTradeAmount: Number(e.target.value) })}
            className="mt-2 w-full px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white"
          />
        </label>

        <label className="block">
          <span className="text-slate-300">Capital Allocation (%)</span>
          <input
            type="number"
            min={1}
            max={100}
            value={data.capitalAllocation}
            onChange={(e) => setData({ ...data, capitalAllocation: Number(e.target.value) })}
            className="mt-2 w-full px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white"
          />
        </label>

        <label className="block">
          <span className="text-slate-300">Maximum Daily Loss (₹)</span>
          <input
            type="number"
            min={0}
            value={data.maxDailyLoss}
            onChange={(e) => setData({ ...data, maxDailyLoss: Number(e.target.value) })}
            className="mt-2 w-full px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white"
          />
        </label>
      </div>

      <div className="bg-slate-800 rounded-lg p-6 border border-slate-700">
        <div className="flex items-center gap-3 text-white font-semibold mb-3">
          <Wallet className="w-5 h-5 text-cyan-400" />
          Portfolio Context
        </div>
        <p className="text-slate-400 text-sm">Current portfolio value</p>
        <p className="text-2xl font-bold text-white">₹{data.portfolioValue.toLocaleString('en-IN')}</p>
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
