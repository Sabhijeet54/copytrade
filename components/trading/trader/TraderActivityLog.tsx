'use client';

import { useEffect, useState } from 'react';

type TraderOrder = {
  id: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  quantity: number;
  price?: number;
  status: string;
  brokerOrderId: string;
  detectedAt: string;
};

type CopiedOrder = {
  id: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  quantity: number;
  clientId?: string;
  status: string;
  error?: string;
  copiedAt: string;
};

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});

export function TraderActivityLog() {
  const [orders, setOrders] = useState<TraderOrder[]>([]);
  const [copiedOrders, setCopiedOrders] = useState<CopiedOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);

  useEffect(() => {
    void refreshActivity();
    
    if (autoRefresh) {
      const interval = setInterval(() => {
        void refreshActivity();
      }, 5000); // Refresh every 5 seconds
      
      return () => clearInterval(interval);
    }
  }, [autoRefresh]);

  async function refreshActivity() {
    try {
      setError(null);

      const [ordersRes, copiedRes] = await Promise.all([
        fetch('/api/v1/trader/orders?limit=10'),
        fetch('/api/v1/trader/copied-orders?limit=10'),
      ]);

      if (ordersRes.ok) {
        const data = await ordersRes.json();
        setOrders(data.orders || []);
      }

      if (copiedRes.ok) {
        const data = await copiedRes.json();
        setCopiedOrders(data.copiedOrders || []);
      }

      setLoading(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load activity');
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
    <div className="space-y-6">
      {error && (
        <div className="rounded-md border border-red-900 bg-red-950 p-3 text-sm text-red-200">
          {error}
        </div>
      )}

      {/* Detected Orders */}
      <section className="rounded-lg border border-slate-700 bg-slate-800 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-white">Detected Orders</h3>
          <button
            onClick={() => void refreshActivity()}
            disabled={loading}
            className="text-xs px-2 py-1 rounded bg-slate-700 hover:bg-slate-600 text-slate-300 disabled:opacity-50"
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        {loading && orders.length === 0 ? (
          <p className="text-sm text-slate-400">Loading detected orders...</p>
        ) : orders.length === 0 ? (
          <p className="text-sm text-slate-400">No orders detected yet. Place a trade in Zerodha to get started.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-700">
                  <th className="text-left py-2 px-3 text-slate-300">Symbol</th>
                  <th className="text-left py-2 px-3 text-slate-300">Side</th>
                  <th className="text-right py-2 px-3 text-slate-300">Qty</th>
                  <th className="text-right py-2 px-3 text-slate-300">Price</th>
                  <th className="text-left py-2 px-3 text-slate-300">Status</th>
                  <th className="text-left py-2 px-3 text-slate-300">Detected At</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id} className="border-b border-slate-700 hover:bg-slate-700/20">
                    <td className="py-3 px-3 font-medium text-white">{order.symbol}</td>
                    <td className="py-3 px-3">
                      <span className={`inline-flex px-2 py-1 rounded text-xs font-semibold ${
                        order.side === 'BUY' ? 'bg-green-900/30 text-green-300' : 'bg-red-900/30 text-red-300'
                      }`}>
                        {order.side}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right text-slate-300">{order.quantity}</td>
                    <td className="py-3 px-3 text-right text-slate-300">
                      {order.price ? currency.format(order.price) : '—'}
                    </td>
                    <td className="py-3 px-3">
                      <span className={`inline-flex px-2 py-1 rounded text-xs font-semibold ${getStatusColor(order.status)}`}>
                        {order.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-400">
                      {new Date(order.detectedAt).toLocaleTimeString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Copied Orders Status */}
      <section className="rounded-lg border border-slate-700 bg-slate-800 p-6">
        <h3 className="text-lg font-semibold text-white mb-4">Copy Status</h3>

        {copiedOrders.length === 0 ? (
          <p className="text-sm text-slate-400">No orders copied yet. When you place a trade, it will be automatically copied to your assigned clients.</p>
        ) : (
          <div className="grid gap-4">
            {copiedOrders.map((order) => (
              <div key={order.id} className="border border-slate-700 rounded-lg p-4 hover:bg-slate-700/20 transition">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-semibold text-white">
                      {order.symbol} {order.side === 'BUY' ? '📈' : '📉'} {order.quantity} units
                    </p>
                    <p className="text-sm text-slate-400 mt-1">Copied at {new Date(order.copiedAt).toLocaleTimeString()}</p>
                  </div>
                  <span className={`inline-flex px-3 py-1 rounded text-xs font-semibold ${getStatusColor(order.status)}`}>
                    {order.status}
                  </span>
                </div>
                {order.error && (
                  <p className="text-xs text-red-300 mt-2">Error: {order.error}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Auto-refresh Toggle */}
      <div className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          id="autoRefresh"
          checked={autoRefresh}
          onChange={(e) => setAutoRefresh(e.target.checked)}
          className="rounded cursor-pointer"
        />
        <label htmlFor="autoRefresh" className="cursor-pointer text-slate-300">
          Auto-refresh activity (Every 5 seconds)
        </label>
      </div>
    </div>
  );
}
