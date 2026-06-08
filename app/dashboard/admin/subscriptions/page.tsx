'use client';

import { useEffect, useState } from 'react';
import { Search, Filter, ChevronLeft, ChevronRight } from 'lucide-react';
import { LoadingState, SkeletonTable } from '@/components/ui/LoadingState';
import { ErrorState } from '@/components/ui/ErrorState';

interface Subscription {
  id: string;
  user: { name: string };
  client: { user: { name: string; email: string } };
  monthlyFee: number;
  planType: string;
  status: string;
  createdAt: string;
}

export default function AdminSubscriptionsPage() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(0);

  const take = 20;

  useEffect(() => {
    fetchSubscriptions();
  }, [page, statusFilter]);

  async function fetchSubscriptions() {
    try {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams({
        skip: (page * take).toString(),
        take: take.toString(),
      });
      if (statusFilter) params.append('status', statusFilter);

      const res = await fetch(`/api/subscriptions?${params}`);
      if (!res.ok) throw new Error('Failed to fetch subscriptions');
      const data = await res.json();
      setSubscriptions(data.subscriptions || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  }

  if (loading) return <SkeletonTable rows={10} />;
  if (error) return <ErrorState title="Error" description={error} onRetry={fetchSubscriptions} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Subscriptions Management</h1>
        <p className="text-slate-400 mt-2">View all trader-client subscriptions</p>
      </div>

      {/* Filters */}
      <div className="bg-slate-800 rounded-lg p-4 border border-slate-700">
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(0);
          }}
          className="px-4 py-2 bg-slate-700 text-white rounded-lg border border-slate-600 focus:border-blue-500 focus:outline-none"
        >
          <option value="">All Status</option>
          <option value="ACTIVE">Active</option>
          <option value="PAUSED">Paused</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-slate-800 rounded-lg border border-slate-700 overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-700 bg-slate-700">
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Trader</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Client</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Email</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Plan</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Monthly Fee</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Status</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Subscribed</th>
            </tr>
          </thead>
          <tbody>
            {subscriptions.map((sub) => (
              <tr key={sub.id} className="border-b border-slate-700 hover:bg-slate-700/50">
                <td className="px-6 py-4 text-white font-semibold">{sub.user?.name || 'Trader'}</td>
                <td className="px-6 py-4 text-white">{sub.client.user.name}</td>
                <td className="px-6 py-4 text-slate-400">{sub.client.user.email}</td>
                <td className="px-6 py-4">
                  <span className="font-semibold text-blue-400">{sub.planType}</span>
                </td>
                <td className="px-6 py-4">
                  <span className="font-semibold text-cyan-400">₹{sub.monthlyFee}</span>
                </td>
                <td className="px-6 py-4">
                  <span
                    className={`text-xs font-semibold px-2 py-1 rounded ${
                      sub.status === 'ACTIVE'
                        ? 'bg-green-900 text-green-300'
                        : sub.status === 'PAUSED'
                        ? 'bg-yellow-900 text-yellow-300'
                        : 'bg-red-900 text-red-300'
                    }`}
                  >
                    {sub.status}
                  </span>
                </td>
                <td className="px-6 py-4 text-slate-400 text-sm">
                  {new Date(sub.createdAt).toLocaleDateString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between">
        <p className="text-slate-400 text-sm">Showing rows {page * take + 1} to {page * take + subscriptions.length}</p>
        <div className="flex gap-2">
          <button
            onClick={() => setPage(Math.max(0, page - 1))}
            disabled={page === 0}
            className="flex items-center gap-1 px-3 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </button>
          <button
            onClick={() => setPage(page + 1)}
            disabled={subscriptions.length < take}
            className="flex items-center gap-1 px-3 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
