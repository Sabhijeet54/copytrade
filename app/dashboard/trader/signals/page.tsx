'use client';

import { useEffect, useState } from 'react';
import { Plus, Edit, Trash2, Clock } from 'lucide-react';
import { LoadingState, SkeletonTable } from '@/components/ui/LoadingState';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';

interface Signal {
  id: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  quantity: number;
  limitPrice?: number | null;
  target?: number | null;
  stopLoss?: number | null;
  status: string;
  createdAt: string;
}

export default function TraderSignalsPage() {
  const [signals, setSignals] = useState<Signal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newSignal, setNewSignal] = useState({
    symbol: '',
    side: 'BUY',
    quantity: 1,
    limitPrice: '',
    stopLoss: '',
    target: '',
    notes: '',
  });

  useEffect(() => {
    fetchSignals();
  }, []);

  async function fetchSignals() {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/signals');
      if (!res.ok) throw new Error('Failed to fetch signals');
      const data = await res.json();
      setSignals(data.signals || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  }

  async function deleteSignal(signalId: string) {
    if (!confirm('Delete this signal?')) return;
    try {
      const res = await fetch(`/api/signals/${signalId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete signal');
      setSignals(signals.filter((s) => s.id !== signalId));
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete signal');
    }
  }

  async function createSignal() {
    try {
      const payload = {
        symbol: newSignal.symbol,
        side: newSignal.side,
        quantity: Number(newSignal.quantity),
        limitPrice: newSignal.limitPrice ? Number(newSignal.limitPrice) : undefined,
        stopLoss: newSignal.stopLoss ? Number(newSignal.stopLoss) : undefined,
        target: newSignal.target ? Number(newSignal.target) : undefined,
        notes: newSignal.notes || undefined,
      };
      const res = await fetch('/api/signals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create signal');
      setCreating(false);
      setNewSignal({
        symbol: '',
        side: 'BUY',
        quantity: 1,
        limitPrice: '',
        stopLoss: '',
        target: '',
        notes: '',
      });
      await fetchSignals();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to create signal');
    }
  }

  async function closeSignal(signalId: string) {
    try {
      const res = await fetch(`/api/signals/${signalId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'CLOSED' }),
      });
      if (!res.ok) throw new Error('Failed to close signal');
      await fetchSignals();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to close signal');
    }
  }

  if (loading) return <SkeletonTable rows={5} />;
  if (error) return <ErrorState title="Error" description={error} onRetry={fetchSignals} />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">My Signals</h1>
          <p className="text-slate-400 mt-2">Create and manage your trading signals</p>
        </div>
        <button
          onClick={() => setCreating((prev) => !prev)}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition"
        >
          <Plus className="w-4 h-4" />
          {creating ? 'Close Form' : 'Create Signal'}
        </button>
      </div>

      {creating && (
        <div className="bg-slate-800 rounded-lg p-6 border border-slate-700 grid grid-cols-1 md:grid-cols-2 gap-4">
          <input
            value={newSignal.symbol}
            onChange={(e) => setNewSignal({ ...newSignal, symbol: e.target.value.toUpperCase() })}
            placeholder="Symbol"
            className="px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white"
          />
          <select
            value={newSignal.side}
            onChange={(e) => setNewSignal({ ...newSignal, side: e.target.value as 'BUY' | 'SELL' })}
            className="px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white"
          >
            <option value="BUY">BUY</option>
            <option value="SELL">SELL</option>
          </select>
          <input
            type="number"
            value={newSignal.quantity}
            onChange={(e) => setNewSignal({ ...newSignal, quantity: Number(e.target.value) })}
            placeholder="Quantity"
            className="px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white"
          />
          <input
            value={newSignal.limitPrice}
            onChange={(e) => setNewSignal({ ...newSignal, limitPrice: e.target.value })}
            placeholder="Entry Price (optional)"
            className="px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white"
          />
          <input
            value={newSignal.target}
            onChange={(e) => setNewSignal({ ...newSignal, target: e.target.value })}
            placeholder="Target (optional)"
            className="px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white"
          />
          <input
            value={newSignal.stopLoss}
            onChange={(e) => setNewSignal({ ...newSignal, stopLoss: e.target.value })}
            placeholder="Stop Loss (optional)"
            className="px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white"
          />
          <textarea
            value={newSignal.notes}
            onChange={(e) => setNewSignal({ ...newSignal, notes: e.target.value })}
            placeholder="Notes (optional)"
            className="md:col-span-2 px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white"
          />
          <button
            onClick={createSignal}
            disabled={!newSignal.symbol || !newSignal.quantity}
            className="md:col-span-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg disabled:opacity-60"
          >
            Publish Signal
          </button>
        </div>
      )}

      {signals.length === 0 ? (
        <EmptyState
          title="No Signals Yet"
          description="Create your first trading signal to share with followers"
          action={{ label: 'Create Signal', onClick: () => setCreating(true) }}
        />
      ) : (
        <div className="space-y-4">
          {signals.map((signal) => (
            <div
              key={signal.id}
              className="bg-slate-800 rounded-lg p-6 border border-slate-700 hover:border-slate-600 transition"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3">
                    <h3 className="text-2xl font-bold text-white">{signal.symbol}</h3>
                    <span
                      className={`text-sm font-semibold px-3 py-1 rounded ${
                        signal.side === 'BUY'
                          ? 'bg-green-900 text-green-300'
                          : 'bg-red-900 text-red-300'
                      }`}
                    >
                      {signal.side}
                    </span>
                    <span className="text-xs bg-slate-700 text-slate-300 px-3 py-1 rounded">
                      {signal.status}
                    </span>
                  </div>
                  <p className="text-slate-400 text-sm mt-2 flex items-center gap-1">
                    <Clock className="w-4 h-4" />
                    Created {new Date(signal.createdAt).toLocaleDateString()}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => closeSignal(signal.id)}
                    className="p-2 hover:bg-slate-700 rounded-lg transition"
                  >
                    <Edit className="w-4 h-4 text-blue-400" />
                  </button>
                  <button
                    onClick={() => deleteSignal(signal.id)}
                    className="p-2 hover:bg-slate-700 rounded-lg transition"
                  >
                    <Trash2 className="w-4 h-4 text-red-400" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 mt-4">
                <div className="bg-slate-700/50 rounded p-4">
                  <p className="text-slate-400 text-xs mb-1">ENTRY</p>
                  <p className="text-xl font-semibold text-white">{signal.limitPrice ? `₹${signal.limitPrice.toFixed(2)}` : 'Market'}</p>
                </div>
                <div className="bg-green-900/30 border border-green-800 rounded p-4">
                  <p className="text-slate-400 text-xs mb-1">TARGET</p>
                  <p className="text-xl font-semibold text-green-400">{signal.target ? `₹${signal.target.toFixed(2)}` : '-'}</p>
                </div>
                <div className="bg-red-900/30 border border-red-800 rounded p-4">
                  <p className="text-slate-400 text-xs mb-1">SL</p>
                  <p className="text-xl font-semibold text-red-400">{signal.stopLoss ? `₹${signal.stopLoss.toFixed(2)}` : '-'}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
