'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { ErrorState } from '@/components/ui/ErrorState';
import { SkeletonTable } from '@/components/ui/LoadingState';

interface TraderProfile {
  trader: {
    id: string;
    user: { name: string; email: string; avatar?: string };
  };
  activeSignals: {
    id: string;
    symbol: string;
    side: 'BUY' | 'SELL';
    quantity: number;
    limitPrice?: number | null;
    target?: number | null;
    stopLoss?: number | null;
    createdAt: string;
  }[];
  plans: { type: 'BASIC' | 'PRO' | 'PREMIUM'; price: number }[];
}

export default function TraderProfilePage() {
  const params = useParams();
  const traderId = params?.id as string;

  const [data, setData] = useState<TraderProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submittingPlan, setSubmittingPlan] = useState<string | null>(null);

  useEffect(() => {
    if (traderId) fetchProfile();
  }, [traderId]);

  async function fetchProfile() {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`/api/traders/${traderId}`);
      if (!res.ok) throw new Error('Failed to load trader profile');
      const profile = await res.json();
      setData(profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load trader profile');
    } finally {
      setLoading(false);
    }
  }

  async function subscribe(planType: 'BASIC' | 'PRO' | 'PREMIUM') {
    try {
      setSubmittingPlan(planType);
      const res = await fetch('/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ traderId, planType }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Subscription failed');
      alert('Subscribed successfully');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Subscription failed');
    } finally {
      setSubmittingPlan(null);
    }
  }

  if (loading) return <SkeletonTable rows={6} />;
  if (error) return <ErrorState title="Error" description={error} onRetry={fetchProfile} />;
  if (!data) return <ErrorState title="No data available" description="No data available" onRetry={fetchProfile} />;

  const { trader } = data;

  return (
    <div className="space-y-6">
      <div className="bg-slate-800 border border-slate-700 rounded-lg p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-white">{trader.user.name}</h1>
            <p className="text-slate-400 mt-1">{trader.user.email}</p>
            <div className="grid grid-cols-2 md:grid-cols-2 gap-3 mt-5 text-sm">
              <Metric label="Trader" value={trader.user.name} />
              <Metric label="Active Signals" value={data.activeSignals.length} />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-lg p-6">
        <h2 className="text-xl font-semibold text-white">Subscription Plans</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
          {data.plans.map((plan) => (
            <div key={plan.type} className="bg-slate-700/50 border border-slate-600 rounded-lg p-4">
              <p className="text-white font-semibold">{plan.type}</p>
              <p className="text-2xl font-bold text-cyan-400 mt-1">₹{plan.price}</p>
              <p className="text-slate-400 text-xs">per month</p>
              <button
                onClick={() => subscribe(plan.type)}
                disabled={submittingPlan === plan.type}
                className="mt-4 w-full px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm disabled:opacity-60"
              >
                {submittingPlan === plan.type ? 'Subscribing...' : `Subscribe ${plan.type}`}
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-lg p-6">
        <h2 className="text-xl font-semibold text-white">Signal History</h2>
        <div className="space-y-3 mt-4">
          {data.activeSignals.length === 0 && <p className="text-slate-400">No active signals.</p>}
          {data.activeSignals.map((signal) => (
            <div key={signal.id} className="bg-slate-700/40 border border-slate-600 rounded-lg p-4 flex items-center justify-between">
              <div>
                <p className="text-white font-semibold">{signal.symbol} <span className={signal.side === 'BUY' ? 'text-green-400' : 'text-red-400'}>{signal.side}</span></p>
                <p className="text-slate-400 text-xs">Qty: {signal.quantity} • {new Date(signal.createdAt).toLocaleString()}</p>
              </div>
              <div className="text-right text-sm">
                <p className="text-slate-300">Entry: {signal.limitPrice ? `₹${signal.limitPrice}` : 'Market'}</p>
                <p className="text-green-400">Target: {signal.target ? `₹${signal.target}` : '-'}</p>
                <p className="text-red-400">SL: {signal.stopLoss ? `₹${signal.stopLoss}` : '-'}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="bg-slate-700/40 border border-slate-600 rounded-lg p-3">
      <p className="text-slate-400 text-xs">{label}</p>
      <p className="text-white font-semibold mt-1">{value}</p>
    </div>
  );
}
