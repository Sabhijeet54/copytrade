'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function TraderCreateSignalPage() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    symbol: '',
    side: 'BUY',
    quantity: 1,
    limitPrice: '',
    target: '',
    stopLoss: '',
  });

  async function publish() {
    try {
      setSubmitting(true);
      setError(null);

      const res = await fetch('/api/signals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symbol: form.symbol,
          side: form.side,
          quantity: Number(form.quantity),
          limitPrice: form.limitPrice ? Number(form.limitPrice) : undefined,
          target: form.target ? Number(form.target) : undefined,
          stopLoss: form.stopLoss ? Number(form.stopLoss) : undefined,
        }),
      });

      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Failed to publish signal');

      router.push('/dashboard/trader/signals');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish signal');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-3xl font-bold text-white">Create Signal</h1>
        <p className="text-slate-400 mt-2">Publish signal for subscribed clients.</p>
      </div>

      {error && <div className="p-3 bg-red-900/30 border border-red-700 text-red-300 rounded">{error}</div>}

      <div className="bg-slate-800 border border-slate-700 rounded-lg p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
        <input
          value={form.symbol}
          onChange={(e) => setForm({ ...form, symbol: e.target.value.toUpperCase() })}
          placeholder="Symbol"
          className="px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white"
        />

        <select
          value={form.side}
          onChange={(e) => setForm({ ...form, side: e.target.value })}
          className="px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white"
        >
          <option value="BUY">BUY</option>
          <option value="SELL">SELL</option>
        </select>

        <input
          type="number"
          value={form.quantity}
          onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
          placeholder="Quantity"
          className="px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white"
        />

        <input
          value={form.limitPrice}
          onChange={(e) => setForm({ ...form, limitPrice: e.target.value })}
          placeholder="Entry"
          className="px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white"
        />

        <input
          value={form.target}
          onChange={(e) => setForm({ ...form, target: e.target.value })}
          placeholder="Target"
          className="px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white"
        />

        <input
          value={form.stopLoss}
          onChange={(e) => setForm({ ...form, stopLoss: e.target.value })}
          placeholder="Stoploss"
          className="px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white"
        />

        <button
          onClick={publish}
          disabled={submitting || !form.symbol}
          className="md:col-span-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-lg"
        >
          {submitting ? 'Publishing...' : 'Publish'}
        </button>
      </div>
    </div>
  );
}
