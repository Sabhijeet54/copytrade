'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Zap, Star, Users, Trash2 } from 'lucide-react';
import { LoadingState, SkeletonTable } from '@/components/ui/LoadingState';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';

interface Subscription {
  id: string;
  planType: string;
  monthlyFee: number;
  status: string;
  createdAt: string;
  trader?: { user?: { name: string } } | null;
}

export default function ClientSubscriptionsPage() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchSubscriptions();
  }, []);

  async function fetchSubscriptions() {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/subscriptions');
      if (!res.ok) throw new Error('Failed to fetch subscriptions');
      const data = await res.json();
      setSubscriptions(data.subscriptions || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  }

  async function unsubscribe(subscriptionId: string) {
    if (!confirm('Unsubscribe from this trader?')) return;
    try {
      const res = await fetch(`/api/subscriptions/${subscriptionId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to unsubscribe');
      setSubscriptions(subscriptions.filter((s) => s.id !== subscriptionId));
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to unsubscribe');
    }
  }

  async function toggleAutoCopy(subscriptionId: string, enabled: boolean) {
    try {
      const res = await fetch(`/api/subscriptions/${subscriptionId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ autoCopy: enabled }),
      });

      if (!res.ok) throw new Error('Failed to update auto copy setting');

      setSubscriptions((prev) =>
        prev.map((sub) =>
          sub.id === subscriptionId
            ? { ...sub, status: enabled ? 'ACTIVE' : 'PAUSED' }
            : sub
        )
      );
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to update auto copy');
    }
  }

  if (loading) return <SkeletonTable rows={3} />;
  if (error) return <ErrorState title="Error" description={error} onRetry={fetchSubscriptions} />;

  if (!subscriptions.length) {
    return (
      <div className="bg-slate-800 border border-slate-700 rounded-lg p-8">
        <h2 className="text-xl font-semibold text-white">No active subscriptions</h2>
        <p className="text-slate-400 mt-2">Browse traders and subscribe to enable auto copy.</p>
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
        <h1 className="text-3xl font-bold text-white">Active Subscriptions</h1>
        <p className="text-slate-400 mt-2">Traders you are currently subscribed to</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {subscriptions.map((sub) => (
          <div
            key={sub.id}
            className="bg-slate-800 rounded-lg p-6 border border-slate-700 hover:border-slate-600 transition"
          >
            <div className="flex items-start justify-between mb-4">
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-white">{sub.trader?.user?.name || 'Trader'}</h3>
                <p className="text-slate-400 text-sm mt-1">
                  Subscribed {new Date(sub.createdAt).toLocaleDateString()}
                </p>
              </div>
              <button
                onClick={() => unsubscribe(sub.id)}
                className="p-2 hover:bg-slate-700 rounded-lg transition"
              >
                <Trash2 className="w-4 h-4 text-red-400" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 bg-slate-700/50 rounded">
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-yellow-500" />
                  <span className="text-slate-300">Plan</span>
                </div>
                <span className="font-semibold text-white">{sub.planType}</span>
              </div>

              <div className="flex items-center justify-between p-3 bg-slate-700/50 rounded">
                <div className="flex items-center gap-2">
                  <Star className="w-4 h-4 text-yellow-500" />
                  <span className="text-slate-300">Trader</span>
                </div>
                <span className="font-semibold text-white">{sub.trader?.user?.name || 'Trader'}</span>
              </div>

              <div className="flex items-center justify-between p-3 bg-slate-700/50 rounded">
                <span className="text-slate-300">Monthly Fee</span>
                <span className="font-semibold text-blue-400">₹{sub.monthlyFee}</span>
              </div>

              <div className="flex items-center justify-between p-3 bg-slate-700/50 rounded">
                <span className="text-slate-300">Auto Copy</span>
                <button
                  onClick={() => toggleAutoCopy(sub.id, sub.status !== 'ACTIVE')}
                  className={`px-3 py-1 rounded text-xs font-semibold ${
                    sub.status === 'ACTIVE'
                      ? 'bg-green-900 text-green-300'
                      : 'bg-slate-700 text-slate-300'
                  }`}
                >
                  {sub.status === 'ACTIVE' ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>

            <div className="mt-4 text-xs text-slate-500">
              Status: <span className="text-slate-300">{sub.status}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
