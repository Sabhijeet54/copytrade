'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Users } from 'lucide-react';
import { SkeletonTable } from '@/components/ui/LoadingState';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';

interface Trader {
  id: string;
  user: { name: string; email: string; avatar?: string };
  _count?: { tradeSignals: number };
}

export default function ClientTradersPage() {
  const [traders, setTraders] = useState<Trader[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchTraders();
  }, []);

  async function fetchTraders() {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/traders?take=20');
      if (!res.ok) throw new Error('Failed to fetch traders');
      const data = await res.json();
      setTraders(data.traders);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  }

  if (loading) return <SkeletonTable rows={5} />;
  if (error) return <ErrorState title="Error" description={error} onRetry={fetchTraders} />;
  if (!traders.length) {
    return (
      <EmptyState
        title="No traders available yet."
        description="No traders available yet."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Traders</h1>
        <p className="text-slate-400 mt-2">Browse traders and subscribe to enable copy trading.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {traders.map((trader) => (
          <Link
            key={trader.id}
            href={`/dashboard/client/traders/${trader.id}`}
            className="group bg-slate-800 rounded-lg p-6 hover:bg-slate-700 transition border border-slate-700"
          >
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white font-bold">
                  {trader.user.name.charAt(0)}
                </div>
                <div>
                  <h3 className="font-semibold text-white group-hover:text-blue-400 transition">
                    {trader.user.name}
                  </h3>
                  <p className="text-slate-400 text-xs mt-1">{trader.user.email}</p>
                </div>
              </div>
              <Users className="w-4 h-4 text-slate-400" />
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Trader</span>
                <span className="font-semibold text-white">{trader.user.name}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Signals</span>
                <span className="font-semibold text-white">{trader._count?.tradeSignals || 0}</span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
