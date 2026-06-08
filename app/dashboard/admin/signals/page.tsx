'use client';

import { useEffect, useState } from 'react';
import { Search, Filter, ChevronLeft, ChevronRight } from 'lucide-react';
import { LoadingState, SkeletonTable } from '@/components/ui/LoadingState';
import { ErrorState } from '@/components/ui/ErrorState';

interface Signal {
  id: string;
  symbol: string;
  type: string;
  entry: number;
  target: number;
  stoploss: number;
  status: string;
  trader: { user: { name: string } };
  createdAt: string;
}

export default function AdminSignalsPage() {
  const [signals, setSignals] = useState<Signal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(0);

  const take = 20;

  useEffect(() => {
    fetchSignals();
  }, [page, searchTerm, statusFilter]);

  async function fetchSignals() {
    try {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams({
        skip: (page * take).toString(),
        take: take.toString(),
      });
      if (searchTerm) params.append('search', searchTerm);
      if (statusFilter) params.append('status', statusFilter);

      const res = await fetch(`/api/signals?${params}`);
      if (!res.ok) throw new Error('Failed to fetch signals');
      const data = await res.json();
      setSignals(data.signals || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  }

  if (loading) return <SkeletonTable rows={10} />;
  if (error) return <ErrorState title="Error" description={error} onRetry={fetchSignals} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Trading Signals</h1>
        <p className="text-slate-400 mt-2">Monitor all trading signals on the platform</p>
      </div>

      {/* Filters */}
      <div className="bg-slate-800 rounded-lg p-4 border border-slate-700 space-y-4">
        <div className="flex gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by symbol..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(0);
              }}
              className="w-full pl-10 pr-4 py-2 bg-slate-700 text-white rounded-lg border border-slate-600 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(0);
            }}
            className="px-4 py-2 bg-slate-700 text-white rounded-lg border border-slate-600 focus:border-blue-500 focus:outline-none"
          >
            <option value="">All Status</option>
            <option value="OPEN">Open</option>
            <option value="CLOSED">Closed</option>
            <option value="PROFIT">Profit</option>
            <option value="LOSS">Loss</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-slate-800 rounded-lg border border-slate-700 overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-700 bg-slate-700">
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Symbol</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Type</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Trader</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Entry</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Target</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">SL</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Status</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Created</th>
            </tr>
          </thead>
          <tbody>
            {signals.map((signal) => (
              <tr key={signal.id} className="border-b border-slate-700 hover:bg-slate-700/50">
                <td className="px-6 py-4 text-white font-semibold">{signal.symbol}</td>
                <td className="px-6 py-4">
                  <span
                    className={`text-xs font-semibold px-2 py-1 rounded ${
                      signal.type === 'BUY'
                        ? 'bg-green-900 text-green-300'
                        : 'bg-red-900 text-red-300'
                    }`}
                  >
                    {signal.type}
                  </span>
                </td>
                <td className="px-6 py-4 text-white">{signal.trader.user.name}</td>
                <td className="px-6 py-4 text-white">₹{signal.entry.toFixed(2)}</td>
                <td className="px-6 py-4 text-green-400">₹{signal.target.toFixed(2)}</td>
                <td className="px-6 py-4 text-red-400">₹{signal.stoploss.toFixed(2)}</td>
                <td className="px-6 py-4">
                  <span
                    className={`text-xs font-semibold px-2 py-1 rounded ${
                      signal.status === 'OPEN'
                        ? 'bg-blue-900 text-blue-300'
                        : signal.status === 'PROFIT'
                        ? 'bg-green-900 text-green-300'
                        : 'bg-red-900 text-red-300'
                    }`}
                  >
                    {signal.status}
                  </span>
                </td>
                <td className="px-6 py-4 text-slate-400 text-sm">
                  {new Date(signal.createdAt).toLocaleDateString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between">
        <p className="text-slate-400 text-sm">Showing rows {page * take + 1} to {page * take + signals.length}</p>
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
            disabled={signals.length < take}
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
