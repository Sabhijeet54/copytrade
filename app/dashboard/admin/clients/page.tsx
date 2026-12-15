'use client';

import { useEffect, useState } from 'react';
import { Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { LoadingState, SkeletonTable } from '@/components/ui/LoadingState';
import { ErrorState } from '@/components/ui/ErrorState';
import { UserActions } from '@/components/admin/UserActions';

interface ClientInfo {
  id: string;
  user: { id: string; name: string; email: string };
  totalInvested: number;
  totalReturns: number;
  portfolioValue: number;
}

export default function AdminClientsPage() {
  const [clients, setClients] = useState<ClientInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(0);

  const take = 20;

  useEffect(() => {
    fetchClients();
  }, [page, searchTerm]);

  async function fetchClients() {
    try {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams({
        skip: (page * take).toString(),
        take: take.toString(),
      });
      if (searchTerm) params.append('search', searchTerm);

      const res = await fetch(`/api/clients?${params}`);
      if (!res.ok) throw new Error('Failed to fetch clients');
      const data = await res.json();
      setClients(data.clients || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  }

  if (loading) return <SkeletonTable rows={10} />;
  if (error) return <ErrorState title="Error" description={error} onRetry={fetchClients} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Clients Management</h1>
        <p className="text-slate-400 mt-2">View all clients and their portfolio information</p>
      </div>

      {/* Search */}
      <div className="bg-slate-800 rounded-lg p-4 border border-slate-700">
        <div className="relative">
          <Search className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search clients..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(0);
            }}
            className="w-full pl-10 pr-4 py-2 bg-slate-700 text-white rounded-lg border border-slate-600 focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-slate-800 rounded-lg border border-slate-700 overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-700 bg-slate-700">
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Name</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Email</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Total Invested</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Returns</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Portfolio Value</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Actions</th>
            </tr>
          </thead>
          <tbody>
            {clients.map((client: ClientInfo) => (
              <tr key={client.id} className="border-b border-slate-700 hover:bg-slate-700/50">
                <td className="px-6 py-4 text-white font-semibold">{client.user.name}</td>
                <td className="px-6 py-4 text-slate-400">{client.user.email}</td>
                <td className="px-6 py-4 text-white">₹{client.totalInvested?.toLocaleString('en-IN') || '0'}</td>
                <td className="px-6 py-4">
                  <span className={client.totalReturns >= 0 ? 'text-green-400' : 'text-red-400'}>
                    ₹{client.totalReturns?.toLocaleString('en-IN') || '0'}
                  </span>
                </td>
                <td className="px-6 py-4 text-white font-semibold">
                  ₹{client.portfolioValue?.toLocaleString('en-IN') || '0'}
                </td>
                <td className="px-6 py-4">
                  <UserActions userId={client.user.id} name={client.user.name} onChanged={fetchClients} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between">
        <p className="text-slate-400 text-sm">Showing rows {page * take + 1} to {page * take + clients.length}</p>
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
            disabled={clients.length < take}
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
