'use client';

import { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { SkeletonTable } from '@/components/ui/LoadingState';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';

interface Subscription {
  id: string;
  client: {
    user: { name: string; email: string };
    copySettings?: {
      autoCopyEnabled: boolean;
      capitalAllocation: number;
      maxTradeAmount: number;
      lastActivityAt?: string;
    };
    brokerAccounts: Array<{
      id: string;
      brokerType: string;
      brokerUserId: string;
      accountNumber?: string;
      isActive: boolean;
      updatedAt: string;
    }>;
  };
  status: string;
  createdAt: string;
}

export default function TraderSubscribersPage() {
  const [subscribers, setSubscribers] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchSubscribers();
  }, []);

  async function fetchSubscribers() {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/subscribers');
      if (!res.ok) throw new Error('Failed to fetch subscribers');
      const data = await res.json();
      setSubscribers(data.subscriptions || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  }

  if (loading) return <SkeletonTable rows={5} />;
  if (error) return <ErrorState title="Error" description={error} onRetry={fetchSubscribers} />;

  if (!subscribers.length) {
    return (
      <EmptyState
        title="No subscribed clients"
        description="No subscribed clients"
        icon={<Users className="w-12 h-12 text-slate-400" />}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Clients</h1>
        <p className="text-slate-400 mt-2">Subscribed clients eligible for copy trading</p>
      </div>

      <div className="bg-slate-800 rounded-lg border border-slate-700 overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-700 bg-slate-700">
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Client Name</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Broker Name</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Broker Status</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Subscription Status</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Auto-Copy</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Capital Allocation</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Maximum Trade Amount</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Last Activity</th>
            </tr>
          </thead>
          <tbody>
            {subscribers.map((sub) => {
              const hasConnectedBroker = sub.client.brokerAccounts.length > 0;
              const primaryBroker = sub.client.brokerAccounts[0];
              const isAutoCopyEnabled = !!sub.client.copySettings?.autoCopyEnabled;

              return (
              <tr key={sub.id} className="border-b border-slate-700 hover:bg-slate-700/50">
                <td className="px-6 py-4 text-white font-semibold">{sub.client.user.name}</td>
                <td className="px-6 py-4">
                  <span className="font-semibold text-blue-400">{primaryBroker?.brokerType?.replace('_', ' ') || '-'}</span>
                </td>
                <td className="px-6 py-4">
                  <span
                    className={`text-xs font-semibold px-2 py-1 rounded ${
                      hasConnectedBroker
                        ? 'bg-green-900 text-green-300'
                        : 'bg-red-900 text-red-300'
                    }`}
                  >
                    {hasConnectedBroker ? 'Connected' : 'Not Connected'}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <span
                    className={`text-xs font-semibold px-2 py-1 rounded ${
                      isAutoCopyEnabled
                        ? 'bg-blue-900 text-blue-300'
                        : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    {isAutoCopyEnabled ? 'ON' : 'OFF'}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <span
                    className={`text-xs font-semibold px-2 py-1 rounded ${
                      sub.status === 'ACTIVE'
                        ? 'bg-green-900 text-green-300'
                        : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    {sub.status}
                  </span>
                </td>
                <td className="px-6 py-4 text-slate-300 text-sm">
                  {sub.client.copySettings?.capitalAllocation ?? 0}%
                </td>
                <td className="px-6 py-4 text-slate-300 text-sm">
                  ₹{(sub.client.copySettings?.maxTradeAmount ?? 0).toLocaleString('en-IN')}
                </td>
                <td className="px-6 py-4 text-slate-400 text-sm">
                  {sub.client.copySettings?.lastActivityAt
                    ? new Date(sub.client.copySettings.lastActivityAt).toLocaleString()
                    : 'No activity'}
                </td>
              </tr>
            )})}
          </tbody>
        </table>
      </div>
    </div>
  );
}
