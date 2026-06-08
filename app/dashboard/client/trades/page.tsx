'use client';

import { useEffect, useState } from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { LoadingState, SkeletonTable } from '@/components/ui/LoadingState';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';

interface CopiedTrade {
  id: string;
  tradeSignal: { symbol: string; side: 'BUY' | 'SELL'; limitPrice?: number | null };
  status: string;
  quantity: number;
  executedPrice?: number | null;
  PnL?: number | null;
  createdAt: string;
}

export default function ClientTradesPage() {
  const [trades, setTrades] = useState<CopiedTrade[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchTrades();
  }, []);

  async function fetchTrades() {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/signals?clientTrades=true');
      if (!res.ok) throw new Error('Failed to fetch trades');
      const data = await res.json();
      setTrades(data.copiedTrades || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  }

  if (loading) return <SkeletonTable rows={5} />;
  if (error) return <ErrorState title="Error" description={error} onRetry={fetchTrades} />;

  if (!trades.length) {
    return (
      <EmptyState
        title="No Trades Yet"
        description="Follow traders to start copying their trades"
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Trade History</h1>
        <p className="text-slate-400 mt-2">Your copied trades from followed traders</p>
      </div>

      <div className="bg-slate-800 rounded-lg overflow-hidden border border-slate-700">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-700 bg-slate-700">
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Symbol</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Type</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Qty</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Entry</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Exit</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Status</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">P&L</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Date</th>
            </tr>
          </thead>
          <tbody>
            {trades.map((trade) => (
              <tr key={trade.id} className="border-b border-slate-700 hover:bg-slate-700/50 transition">
                <td className="px-6 py-4 text-white font-semibold">{trade.tradeSignal.symbol}</td>
                <td className="px-6 py-4">
                  <span
                    className={`text-sm font-semibold px-2 py-1 rounded ${
                      trade.tradeSignal.side === 'BUY'
                        ? 'bg-green-900 text-green-300'
                        : 'bg-red-900 text-red-300'
                    }`}
                  >
                    {trade.tradeSignal.side}
                  </span>
                </td>
                <td className="px-6 py-4 text-white">{trade.quantity}</td>
                <td className="px-6 py-4 text-white">{trade.tradeSignal.limitPrice ? `₹${trade.tradeSignal.limitPrice.toFixed(2)}` : 'Market'}</td>
                <td className="px-6 py-4 text-white">
                  {trade.executedPrice ? `₹${trade.executedPrice.toFixed(2)}` : '-'}
                </td>
                <td className="px-6 py-4">
                  <span
                    className={`text-xs font-semibold px-2 py-1 rounded ${
                      trade.status === 'CLOSED'
                        ? 'bg-slate-700 text-slate-300'
                        : 'bg-blue-900 text-blue-300'
                    }`}
                  >
                    {trade.status}
                  </span>
                </td>
                <td className="px-6 py-4">
                  {trade.PnL !== undefined && trade.PnL !== null ? (
                    <div className="flex items-center gap-1">
                      {trade.PnL >= 0 ? (
                        <>
                          <TrendingUp className="w-4 h-4 text-green-500" />
                          <span className="font-semibold text-green-400">+₹{trade.PnL.toFixed(2)}</span>
                        </>
                      ) : (
                        <>
                          <TrendingDown className="w-4 h-4 text-red-500" />
                          <span className="font-semibold text-red-400">-₹{Math.abs(trade.PnL).toFixed(2)}</span>
                        </>
                      )}
                    </div>
                  ) : (
                    '-'
                  )}
                </td>
                <td className="px-6 py-4 text-slate-400 text-sm">
                  {new Date(trade.createdAt).toLocaleDateString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
