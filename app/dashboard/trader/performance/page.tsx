'use client';

import { useEffect, useState } from 'react';
import { TrendingUp, TrendingDown, Zap, BarChart3 } from 'lucide-react';
import { LoadingState } from '@/components/ui/LoadingState';
import { ErrorState } from '@/components/ui/ErrorState';

interface TraderStats {
  winRate: number;
  totalTrades: number;
  totalReturnPercentage: number;
  rating: number;
}

export default function TraderPerformancePage() {
  const [stats, setStats] = useState<TraderStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchPerformance();
  }, []);

  async function fetchPerformance() {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/traders?me=true');
      if (!res.ok) throw new Error('Failed to fetch performance');
      const data = await res.json();
      setStats(data.trader);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="animate-pulse space-y-6">
        <div className="h-10 bg-slate-700 rounded w-1/3"></div>
        <div className="grid grid-cols-2 gap-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-32 bg-slate-800 rounded-lg"></div>
          ))}
        </div>
      </div>
    );
  }
  if (error) return <ErrorState title="Error" description={error} onRetry={fetchPerformance} />;
  if (!stats) return <ErrorState title="No Data" description="Unable to load performance data" />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Performance Statistics</h1>
        <p className="text-slate-400 mt-2">Your trading performance overview</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-slate-800 rounded-lg p-6 border border-slate-700">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-slate-400 text-sm font-semibold">Win Rate</h3>
            <Zap className="w-5 h-5 text-yellow-500" />
          </div>
          <p className="text-3xl font-bold text-white">{stats.winRate.toFixed(1)}%</p>
          <p className="text-xs text-slate-500 mt-2">Trades won vs total</p>
        </div>

        <div className="bg-slate-800 rounded-lg p-6 border border-slate-700">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-slate-400 text-sm font-semibold">Total Trades</h3>
            <BarChart3 className="w-5 h-5 text-blue-500" />
          </div>
          <p className="text-3xl font-bold text-white">{stats.totalTrades}</p>
          <p className="text-xs text-slate-500 mt-2">All time trades</p>
        </div>

        <div className="bg-slate-800 rounded-lg p-6 border border-slate-700">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-slate-400 text-sm font-semibold">Total Return</h3>
            {stats.totalReturnPercentage >= 0 ? (
              <TrendingUp className="w-5 h-5 text-green-500" />
            ) : (
              <TrendingDown className="w-5 h-5 text-red-500" />
            )}
          </div>
          <p
            className={`text-3xl font-bold ${
              stats.totalReturnPercentage >= 0 ? 'text-green-400' : 'text-red-400'
            }`}
          >
            {stats.totalReturnPercentage.toFixed(1)}%
          </p>
          <p className="text-xs text-slate-500 mt-2">Cumulative return</p>
        </div>

        <div className="bg-slate-800 rounded-lg p-6 border border-slate-700">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-slate-400 text-sm font-semibold">Rating</h3>
            <Zap className="w-5 h-5 text-yellow-500" />
          </div>
          <p className="text-3xl font-bold text-white">{stats.rating.toFixed(1)}</p>
          <p className="text-xs text-slate-500 mt-2">Out of 5.0</p>
        </div>
      </div>

      <div className="bg-slate-800 rounded-lg p-6 border border-slate-700">
        <h2 className="text-xl font-semibold text-white mb-4">Performance Summary</h2>
        <div className="space-y-4">
          <div className="flex items-center justify-between py-2 border-b border-slate-700">
            <span className="text-slate-400">Avg. Win % per Trade</span>
            <span className="font-semibold text-green-400">
              {(stats.totalReturnPercentage / Math.max(stats.totalTrades, 1)).toFixed(2)}%
            </span>
          </div>
          <div className="flex items-center justify-between py-2 border-b border-slate-700">
            <span className="text-slate-400">Consistency Score</span>
            <span className="font-semibold text-blue-400">
              {Math.round((stats.winRate * stats.rating) / 10)}%
            </span>
          </div>
          <div className="flex items-center justify-between py-2">
            <span className="text-slate-400">Trader Status</span>
            <span className="text-xs bg-green-900 text-green-300 px-3 py-1 rounded font-semibold">
              Active
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
