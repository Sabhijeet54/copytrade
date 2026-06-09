'use client';

import { useEffect, useState } from 'react';

type CopiedTradeRecord = {
  id: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  signalQuantity: number;
  executionQuantity: number;
  signalPrice?: number;
  executionPrice?: number;
  status: string;
  brokerOrderId?: string;
  errorMessage?: string;
  executedAt: string;
  traderName?: string;
};

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});

export function CopiedTradesPanel() {
  const [trades, setTrades] = useState<CopiedTradeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);

  useEffect(() => {
    void refreshTrades();

    if (autoRefresh) {
      const interval = setInterval(() => {
        void refreshTrades();
      }, 5000);

      return () => clearInterval(interval);
    }
  }, [autoRefresh]);

  async function refreshTrades() {
    try {
      setError(null);
      const response = await fetch('/api/v1/client/copied-trades?limit=20');

      if (!response.ok) {
        throw new Error('Failed to load copied trades');
      }

      const data = await response.json();
      setTrades(data.trades || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load copied trades');
    } finally {
      setLoading(false);
    }
  }

  const getStatusColor = (status: string) => {
    switch (status?.toUpperCase()) {
      case 'EXECUTED':
        return 'text-green-400 bg-green-900/20';
      case 'PENDING':
        return 'text-yellow-400 bg-yellow-900/20';
      case 'REJECTED':
      case 'FAILED':
        return 'text-red-400 bg-red-900/20';
      default:
        return 'text-slate-400 bg-slate-900/20';
    }
  };

  return (
    <div className="space-y-5">
      {error && (
        <div className="rounded-md border border-red-900 bg-red-950 p-3 text-sm text-red-200">
          {error}
        </div>
      )}

      <section className="rounded-lg border border-slate-700 bg-slate-800 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold text-white">Copied Trades</h2>
          <button
            onClick={() => void refreshTrades()}
            disabled={loading}
            className="text-xs px-2 py-1 rounded bg-slate-700 hover:bg-slate-600 text-slate-300 disabled:opacity-50"
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        {loading && trades.length === 0 ? (
          <p className="text-slate-400">Loading copied trades...</p>
        ) : trades.length === 0 ? (
          <p className="text-slate-400">
            No copied trades yet. When your assigned trader places orders, they will appear here and be automatically copied to your account.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-700">
                  <th className="text-left py-3 px-3 text-slate-300">Symbol</th>
                  <th className="text-left py-3 px-3 text-slate-300">Side</th>
                  <th className="text-right py-3 px-3 text-slate-300">Order Qty</th>
                  <th className="text-right py-3 px-3 text-slate-300">Executed Qty</th>
                  <th className="text-right py-3 px-3 text-slate-300">Price</th>
                  <th className="text-left py-3 px-3 text-slate-300">Broker Order</th>
                  <th className="text-left py-3 px-3 text-slate-300">Status</th>
                  <th className="text-left py-3 px-3 text-slate-300">Time</th>
                </tr>
              </thead>
              <tbody>
                {trades.map((trade) => (
                  <tr key={trade.id} className="border-b border-slate-700 hover:bg-slate-700/20">
                    <td className="py-3 px-3 font-medium text-white">{trade.symbol}</td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex px-2 py-1 rounded text-xs font-semibold ${
                          trade.side === 'BUY'
                            ? 'bg-green-900/30 text-green-300'
                            : 'bg-red-900/30 text-red-300'
                        }`}
                      >
                        {trade.side}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right text-slate-300">{trade.signalQuantity}</td>
                    <td className="py-3 px-3 text-right text-slate-300">{trade.executionQuantity}</td>
                    <td className="py-3 px-3 text-right text-slate-300">
                      {trade.executionPrice ? currency.format(trade.executionPrice) : '—'}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-400 font-mono">
                      {trade.brokerOrderId ? trade.brokerOrderId.substring(0, 12) : '—'}
                    </td>
                    <td className="py-3 px-3">
                      <span className={`inline-flex px-2 py-1 rounded text-xs font-semibold ${getStatusColor(trade.status)}`}>
                        {trade.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-400">
                      {new Date(trade.executedAt).toLocaleTimeString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Auto-refresh Toggle */}
        <div className="flex items-center gap-2 text-sm mt-4 pt-4 border-t border-slate-700">
          <input
            type="checkbox"
            id="autoRefresh"
            checked={autoRefresh}
            onChange={(e) => setAutoRefresh(e.target.checked)}
            className="rounded cursor-pointer"
          />
          <label htmlFor="autoRefresh" className="cursor-pointer text-slate-300">
            Auto-refresh (Every 5 seconds)
          </label>
        </div>
      </section>
    </div>
  );
}
