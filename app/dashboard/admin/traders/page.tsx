'use client';

import { useEffect, useState } from 'react';
import { Search, Filter, ChevronLeft, ChevronRight } from 'lucide-react';
import { LoadingState, SkeletonTable } from '@/components/ui/LoadingState';
import { ErrorState } from '@/components/ui/ErrorState';
import { UserActions } from '@/components/admin/UserActions';

interface TraderInfo {
  id: string;
  user: { id: string; name: string; email: string };
  winRate: number;
  totalTrades: number;
  isVerified: boolean;
  rating: number;
}

export default function AdminTradersPage() {
  const [traders, setTraders] = useState<TraderInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(0);
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  const take = 20;

  useEffect(() => {
    fetchTraders();
  }, [page, searchTerm, verifiedOnly]);

  async function fetchTraders() {
    try {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams({
        skip: (page * take).toString(),
        take: take.toString(),
      });
      if (searchTerm) params.append('search', searchTerm);
      if (verifiedOnly) params.append('verified', 'true');

      const res = await fetch(`/api/traders?${params}`);
      if (!res.ok) throw new Error('Failed to fetch traders');
      const data = await res.json();
      setTraders(data.traders || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  }

  if (loading) return <SkeletonTable rows={10} />;
  if (error) return <ErrorState title="Error" description={error} onRetry={fetchTraders} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Traders Management</h1>
        <p className="text-slate-400 mt-2">Manage and verify traders on the platform</p>
      </div>

      {/* Filters */}
      <div className="bg-slate-800 rounded-lg p-4 border border-slate-700 space-y-4">
        <div className="flex gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search traders..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(0);
              }}
              className="w-full pl-10 pr-4 py-2 bg-slate-700 text-white rounded-lg border border-slate-600 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <label className="flex items-center gap-2 px-4 py-2 bg-slate-700 rounded-lg cursor-pointer hover:bg-slate-600 transition">
            <input
              type="checkbox"
              checked={verifiedOnly}
              onChange={(e) => {
                setVerifiedOnly(e.target.checked);
                setPage(0);
              }}
              className="w-4 h-4"
            />
            <span className="text-white text-sm">Verified Only</span>
          </label>
        </div>
      </div>

      {/* Table */}
      <div className="bg-slate-800 rounded-lg border border-slate-700 overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-700 bg-slate-700">
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Name</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Email</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Win Rate</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Trades</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Rating</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Verified</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Actions</th>
            </tr>
          </thead>
          <tbody>
            {traders.map((trader) => (
              <tr key={trader.id} className="border-b border-slate-700 hover:bg-slate-700/50">
                <td className="px-6 py-4 text-white font-semibold">{trader.user.name}</td>
                <td className="px-6 py-4 text-slate-400">{trader.user.email}</td>
                <td className="px-6 py-4">
                  <span className="font-semibold text-green-400">{trader.winRate.toFixed(1)}%</span>
                </td>
                <td className="px-6 py-4 text-white">{trader.totalTrades}</td>
                <td className="px-6 py-4">
                  <span className="font-semibold text-yellow-400">{trader.rating.toFixed(1)} ⭐</span>
                </td>
                <td className="px-6 py-4">
                  <span
                    className={`text-xs font-semibold px-2 py-1 rounded ${
                      trader.isVerified
                        ? 'bg-green-900 text-green-300'
                        : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    {trader.isVerified ? 'Verified' : 'Pending'}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <UserActions userId={trader.user.id} name={trader.user.name} onChanged={fetchTraders} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between">
        <p className="text-slate-400 text-sm">Showing rows {page * take + 1} to {page * take + traders.length}</p>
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
            disabled={traders.length < take}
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
