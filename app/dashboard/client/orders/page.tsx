'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ErrorState } from '@/components/ui/ErrorState';
import { SkeletonTable } from '@/components/ui/LoadingState';

interface ClientOrder {
  id: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  executionQuantity: number;
  signalPrice?: number | null;
  executionPrice?: number | null;
  brokerOrderId?: string | null;
  status: string;
  createdAt: string;
}

export default function ClientOrdersPage() {
  const [orders, setOrders] = useState<ClientOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchOrders();
  }, []);

  async function fetchOrders() {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/orders');
      if (!res.ok) throw new Error('Failed to load orders');
      const data = await res.json();
      setOrders(data.orders || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load orders');
    } finally {
      setLoading(false);
    }
  }

  if (loading) return <SkeletonTable rows={6} />;
  if (error) return <ErrorState title="Error" description={error} onRetry={fetchOrders} />;

  if (!orders.length) {
    return (
      <div className="bg-slate-800 border border-slate-700 rounded-lg p-8">
        <h2 className="text-xl font-semibold text-white">No orders</h2>
        <p className="text-slate-400 mt-2">Subscribe to traders and enable auto copy to receive orders.</p>
        <Link
          href="/dashboard/client/traders"
          className="inline-flex mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg"
        >
          Browse Traders
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Orders</h1>
        <p className="text-slate-400 mt-2">Real broker execution records</p>
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-lg overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-700 bg-slate-700/50">
              <th className="px-6 py-3 text-left text-sm font-semibold text-slate-300">Symbol</th>
              <th className="px-6 py-3 text-left text-sm font-semibold text-slate-300">Buy/Sell</th>
              <th className="px-6 py-3 text-left text-sm font-semibold text-slate-300">Qty</th>
              <th className="px-6 py-3 text-left text-sm font-semibold text-slate-300">Price</th>
              <th className="px-6 py-3 text-left text-sm font-semibold text-slate-300">Broker Order Id</th>
              <th className="px-6 py-3 text-left text-sm font-semibold text-slate-300">Status</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id} className="border-b border-slate-700 hover:bg-slate-700/30">
                <td className="px-6 py-4 text-white font-semibold">{order.symbol}</td>
                <td className="px-6 py-4 text-slate-300">{order.side}</td>
                <td className="px-6 py-4 text-slate-300">{order.executionQuantity}</td>
                <td className="px-6 py-4 text-slate-300">
                  {order.executionPrice ?? order.signalPrice ?? '-'}
                </td>
                <td className="px-6 py-4 text-slate-300">{order.brokerOrderId || '-'}</td>
                <td className="px-6 py-4 text-slate-300">{order.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
