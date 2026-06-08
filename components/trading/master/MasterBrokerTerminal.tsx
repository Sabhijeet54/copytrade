'use client';

import { FormEvent, useState } from 'react';

export function MasterBrokerTerminal() {
  const [apiKey, setApiKey] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      setIsSaving(true);
      setError(null);
      setSuccess(null);

      const response = await fetch('/api/v1/master/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey, apiSecret }),
      });

      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.error || 'Failed to save credentials');
      }

      setApiKey('');
      setApiSecret('');
      setSuccess(payload.message || 'Credentials saved successfully');
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Failed to save credentials');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section className="rounded-lg border border-slate-700 bg-slate-800 p-6">
      <h2 className="text-xl font-semibold text-white">Master Broker Settings</h2>
      <p className="mt-1 text-sm text-slate-400">Save Zerodha credentials securely in PostgreSQL via Prisma.</p>

      {error && (
        <div className="mt-4 rounded-md border border-red-900 bg-red-950 p-3 text-sm text-red-200">
          {error}
        </div>
      )}

      {success && (
        <div className="mt-4 rounded-md border border-green-900 bg-green-950 p-3 text-sm text-green-200">
          {success}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <label className="block space-y-2">
          <span className="text-sm text-slate-300">Zerodha API Key</span>
          <input
            value={apiKey}
            onChange={(event) => setApiKey(event.target.value)}
            placeholder="Enter Kite API Key"
            className="w-full rounded-md border border-slate-600 bg-slate-900 px-3 py-3 text-white outline-none focus:border-blue-500"
            autoComplete="off"
            required
          />
        </label>

        <label className="block space-y-2">
          <span className="text-sm text-slate-300">Zerodha API Secret</span>
          <input
            type="password"
            value={apiSecret}
            onChange={(event) => setApiSecret(event.target.value)}
            placeholder="Enter Kite API Secret"
            className="w-full rounded-md border border-slate-600 bg-slate-900 px-3 py-3 text-white outline-none focus:border-blue-500"
            autoComplete="off"
            required
          />
        </label>

        <button
          type="submit"
          disabled={isSaving}
          className="w-full rounded-md bg-blue-600 px-4 py-3 font-semibold text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSaving ? 'Saving...' : 'Save Master Credentials'}
        </button>
      </form>
    </section>
  );
}
