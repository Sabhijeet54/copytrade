'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ErrorState } from '@/components/ui/ErrorState';
import { SkeletonTable } from '@/components/ui/LoadingState';
import { FollowerTradingPanel } from '@/components/trading/client/FollowerTradingPanel';

interface BrokerAccount {
  id: string;
  brokerType: string;
  brokerUserId: string;
  balance: number;
  isActive: boolean;
}

interface Subscription {
  id: string;
  status: string;
  user?: { name: string };
}

interface Order {
  id: string;
  symbol: string;
  side: string;
  executionQuantity: number;
  executionPrice?: number | null;
  brokerOrderId?: string | null;
  status: string;
}

export default function ClientDashboard() {
  const [brokers, setBrokers] = useState<BrokerAccount[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchData();
    // Refresh every 30 seconds
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, []);

  async function fetchData() {
    try {
      setError(null);

      const [brokersRes, subscriptionsRes, ordersRes] = await Promise.all([
        fetch('/api/v1/client/broker'),
        fetch('/api/subscriptions'),
        fetch('/api/orders'),
      ]);

      if (!brokersRes.ok) {
        throw new Error(await brokersRes.text());
      }

      const brokerData = await brokersRes.json();
      if (brokerData.broker) {
        setBrokers([brokerData.broker]);
      } else {
        setBrokers([]);
      }

      if (subscriptionsRes.ok) {
        const subscriptionsData = await subscriptionsRes.json();
        setSubscriptions(subscriptionsData.subscriptions || []);
      }

      if (ordersRes.ok) {
        const ordersData = await ordersRes.json();
        setOrders(ordersData.orders || []);
      }

      setLoading(false);
    } catch (err) {
      console.error('Dashboard fetch error:', err);
      setError(err instanceof Error ? err.message : 'Failed to load dashboard');
      setLoading(false);
    }
  }

  if (loading && brokers.length === 0) return <SkeletonTable rows={6} />;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-white">Client Dashboard</h1>
        <p className="text-slate-400 mt-2">Simple copy trading workflow</p>
      </div>

      {error && (
        <div className="rounded-md border border-red-900 bg-red-950 p-4 text-red-200">
          <p className="font-semibold">Connection Error</p>
          <p className="text-sm mt-1">{error}</p>
          <button
            onClick={fetchData}
            className="mt-3 px-3 py-1 bg-red-700 hover:bg-red-600 text-white text-sm rounded"
          >
            Retry
          </button>
        </div>
      )}

      <section className="bg-slate-800 border border-slate-700 rounded-lg p-6">
        <h2 className="text-xl font-semibold text-white">1. Broker Connection</h2>
        {brokers.length === 0 ? (
          <div className="mt-3">
            <p className="text-slate-400">No broker connected</p>
            <Link href="/dashboard/client" className="inline-flex mt-3 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg">
              Connect Zerodha
            </Link>
          </div>
        ) : (
          <div className="mt-3 space-y-2">
            {brokers.map((broker) => (
              <div key={broker.id} className="flex justify-between bg-slate-700/40 rounded p-3">
                <div>
                  <p className="text-slate-300 font-medium">{broker.brokerType} • {broker.brokerUserId}</p>
                  <p className="text-xs text-slate-500 mt-1">Balance: ₹{broker.balance.toLocaleString('en-IN')}</p>
                </div>
                <span className={broker.isActive ? 'text-green-400 font-semibold' : 'text-red-400'}>
                  {broker.isActive ? '✓ Connected' : '✗ Offline'}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="bg-slate-800 border border-slate-700 rounded-lg p-6">
        <h2 className="text-xl font-semibold text-white">2. Subscriptions</h2>
        {subscriptions.length === 0 ? (
          <div className="mt-3">
            <p className="text-slate-400">No active subscriptions</p>
            <Link href="/dashboard/client/traders" className="inline-flex mt-3 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg">
              Browse Traders
            </Link>
          </div>
        ) : (
          <div className="mt-3 space-y-2">
            {subscriptions.slice(0, 5).map((subscription) => (
              <div key={subscription.id} className="flex justify-between bg-slate-700/40 rounded p-3">
                <span className="text-slate-300">{subscription.user?.name || 'Trader'}</span>
                <span className={subscription.status === 'ACTIVE' ? 'text-green-400' : 'text-slate-300'}>
                  Auto Copy {subscription.status === 'ACTIVE' ? 'ON' : 'OFF'}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="bg-slate-800 border border-slate-700 rounded-lg p-6">
        <h2 className="text-xl font-semibold text-white">3. Live Trading Control</h2>
        <p className="text-slate-400 text-sm mt-1">Manage auto-copy and connect broker</p>
        <div className="mt-4">
          <FollowerTradingPanel />
        </div>
      </section>

      <section className="bg-slate-800 border border-slate-700 rounded-lg p-6">
        <h2 className="text-xl font-semibold text-white">4. Recent Orders</h2>
        {orders.length === 0 ? (
          <div className="mt-3">
            <p className="text-slate-400">No copy trade orders yet</p>
          </div>
        ) : (
          <div className="mt-3 space-y-2">
            {orders.slice(0, 5).map((order) => (
              <div key={order.id} className="grid grid-cols-6 gap-2 bg-slate-700/40 rounded p-3 text-sm">
                <span className="text-white font-semibold">{order.symbol}</span>
                <span className="text-slate-300">{order.side}</span>
                <span className="text-slate-300">Qty {order.executionQuantity}</span>
                <span className="text-slate-300">{order.executionPrice ?? '-'}</span>
                <span className="text-slate-300">{order.brokerOrderId || '-'}</span>
                <span className="text-slate-300">{order.status}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
