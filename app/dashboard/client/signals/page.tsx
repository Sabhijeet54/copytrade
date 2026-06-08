'use client';

import { useEffect, useState } from 'react';
import { TrendingUp, TrendingDown, Clock } from 'lucide-react';
import { LoadingState, SkeletonTable } from '@/components/ui/LoadingState';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';

interface Signal {
  id: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  limitPrice?: number | null;
  target?: number | null;
  stopLoss?: number | null;
  status: string;
  trader: { user: { name: string } };
  createdAt: string;
}

export default function ClientSignalsPage() {
  const [signals, setSignals] = useState<Signal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function copySignal(signalId: string) {
    try {
      const res = await fetch('/api/signals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ signalId, mode: 'MANUAL_COPY' }),
      });
      if (!res.ok) {
        alert('Signal received. Manual copy will be available after execution API rollout.');
        return;
      }
      alert('Signal copied successfully');
    } catch {
      alert('Signal received. Manual copy will be available after execution API rollout.');
    }
  }

  useEffect(() => {
    fetchSignals();
  }, []);

  async function fetchSignals() {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/signals?feed=client&status=ACTIVE');
      if (!res.ok) throw new Error('Failed to fetch signals');
      const data = await res.json();
      setSignals(data.signals || []);

    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  }

  if (loading) return <SkeletonTable rows={5} />;
  if (error) return <ErrorState title="Error" description={error} onRetry={fetchSignals} />;

  if (!signals.length) {
    return (
      <EmptyState
        title="No Active Signals"
        description="Active trading signals from your followed traders will appear here"
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Trading Signals Feed</h1>
        <p className="text-slate-400 mt-2">Latest signals from traders you follow</p>
      </div>

      <div className="space-y-4">
        {signals.map((signal) => (
          <div
            key={signal.id}
            className="bg-slate-800 rounded-lg p-6 border border-slate-700 hover:border-slate-600 transition"
          >
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-xl font-semibold text-white">{signal.symbol}</h3>
                <p className="text-slate-400 text-sm">by {signal.trader.user.name}</p>
              </div>
              <span
                className={`px-3 py-1 rounded-full text-sm font-semibold ${
                  signal.side === 'BUY'
                    ? 'bg-green-900 text-green-300'
                    : 'bg-red-900 text-red-300'
                }`}
              >
                {signal.side}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-4 mb-4">
              <div className="bg-slate-700/50 rounded p-4">
                <p className="text-slate-400 text-sm mb-1">Entry Price</p>
                <p className="text-2xl font-semibold text-white">{signal.limitPrice ? `₹${signal.limitPrice.toFixed(2)}` : 'Market'}</p>
              </div>
              <div className="bg-green-900/30 rounded p-4 border border-green-800">
                <p className="text-slate-400 text-sm mb-1">Target</p>
                <p className="text-2xl font-semibold text-green-400">{signal.target ? `₹${signal.target.toFixed(2)}` : '-'}</p>
              </div>
              <div className="bg-red-900/30 rounded p-4 border border-red-800">
                <p className="text-slate-400 text-sm mb-1">Stop Loss</p>
                <p className="text-2xl font-semibold text-red-400">{signal.stopLoss ? `₹${signal.stopLoss.toFixed(2)}` : '-'}</p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-700">
              <div className="flex items-center gap-2 text-slate-400 text-sm">
                <Clock className="w-4 h-4" />
                {new Date(signal.createdAt).toLocaleTimeString()}
              </div>
              <span className="text-xs bg-blue-900 text-blue-300 px-3 py-1 rounded">
                {signal.status}
              </span>
            </div>

            <button
              onClick={() => copySignal(signal.id)}
              className="w-full mt-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg transition"
            >
              Copy Signal
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
