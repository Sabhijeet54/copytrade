'use client';

import { useEffect, useState } from 'react';
import { ErrorState } from '@/components/ui/ErrorState';
import { SkeletonTable } from '@/components/ui/LoadingState';

interface AnalyticsData {
  stats: {
    totalUsers: number;
    totalSignals: number;
    monthlyRevenue: number;
    totalConnections: number;
  };
  brokerStats: { brokerType: string; _count: number }[];
}

export default function AdminAnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchAnalytics();
  }, []);

  async function fetchAnalytics() {
    try {
      setLoading(true);
      const res = await fetch('/api/dashboard/admin');
      if (!res.ok) throw new Error('Failed to load analytics');
      setData(await res.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  }

  if (loading) return <SkeletonTable rows={4} />;
  if (error) return <ErrorState title="Error" description={error} onRetry={fetchAnalytics} />;
  if (!data) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Platform Analytics</h1>
        <p className="text-slate-400 mt-2">Real-time operational metrics</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Total Users" value={data.stats.totalUsers} />
        <Stat label="Signals" value={data.stats.totalSignals} />
        <Stat label="Revenue" value={`₹${data.stats.monthlyRevenue.toLocaleString('en-IN')}`} />
        <Stat label="Broker Connections" value={data.stats.totalConnections} />
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-lg p-6">
        <h2 className="text-white font-semibold mb-4">Broker Distribution</h2>
        <div className="space-y-3">
          {data.brokerStats.map((item) => (
            <div key={item.brokerType} className="flex items-center justify-between border-b border-slate-700 pb-2">
              <span className="text-slate-300">{item.brokerType}</span>
              <span className="text-white font-semibold">{item._count}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="bg-slate-800 border border-slate-700 rounded-lg p-5">
      <p className="text-slate-400 text-sm">{label}</p>
      <p className="text-white text-2xl font-bold mt-2">{value}</p>
    </div>
  );
}
