'use client';

import { useEffect, useState } from 'react';
import { Users, TrendingUp, Star } from 'lucide-react';
import { LoadingState, SkeletonTable } from '@/components/ui/LoadingState';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';

interface Follower {
  id: string;
  client: { user: { name: string; email: string } };
  createdAt: string;
}

export default function TraderFollowersPage() {
  const [followers, setFollowers] = useState<Follower[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchFollowers();
  }, []);

  async function fetchFollowers() {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/followers?role=trader');
      if (!res.ok) throw new Error('Failed to fetch followers');
      const data = await res.json();
      setFollowers(data.followers || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  }

  if (loading) return <SkeletonTable rows={5} />;
  if (error) return <ErrorState title="Error" description={error} onRetry={fetchFollowers} />;

  if (!followers.length) {
    return (
      <EmptyState
        title="No Followers Yet"
        description="As you share more signals, you'll build a following"
        icon={<Users className="w-12 h-12 text-slate-400" />}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">My Followers</h1>
        <p className="text-slate-400 mt-2">Clients following your trading signals</p>
      </div>

      <div className="bg-slate-800 rounded-lg p-6 border border-slate-700">
        <div className="flex items-center gap-2 mb-6">
          <Users className="w-5 h-5 text-blue-400" />
          <h2 className="text-lg font-semibold text-white">Total Followers: {followers.length}</h2>
        </div>

        <div className="space-y-3">
          {followers.map((follower) => (
            <div
              key={follower.id}
              className="bg-slate-700/50 rounded-lg p-4 flex items-start justify-between border border-slate-600"
            >
              <div className="flex-1">
                <h3 className="font-semibold text-white">{follower.client.user.name}</h3>
                <p className="text-slate-400 text-sm">{follower.client.user.email}</p>
                <p className="text-slate-500 text-xs mt-2">
                  Following since {new Date(follower.createdAt).toLocaleDateString()}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 bg-blue-500/20 rounded-full flex items-center justify-center">
                  <Star className="w-5 h-5 text-yellow-500" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
