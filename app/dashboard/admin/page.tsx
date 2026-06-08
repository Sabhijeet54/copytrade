'use client';

import { useEffect, useState } from 'react';
import { ErrorState } from '@/components/ui/ErrorState';
import { SkeletonTable } from '@/components/ui/LoadingState';
import {
  Users,
  TrendingUp,
  Activity,
  AlertCircle,
} from 'lucide-react';

export default function AdminDashboard() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/dashboard/admin');
      if (!res.ok) throw new Error('Failed to load admin dashboard');
      setData(await res.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin dashboard');
    } finally {
      setLoading(false);
    }
  }

  if (loading) return <SkeletonTable rows={6} />;
  if (error) return <ErrorState title="Error" description={error} onRetry={fetchData} />;
  if (!data) return null;

  const stats = [
    { label: 'Total Users', value: data.stats.totalUsers.toLocaleString('en-IN'), icon: Users, color: 'blue' },
    { label: 'Traders', value: data.stats.totalTraders.toLocaleString('en-IN'), icon: TrendingUp, color: 'green' },
    { label: 'Signals', value: data.stats.totalSignals.toLocaleString('en-IN'), icon: Activity, color: 'purple' },
    { label: 'Broker Connections', value: data.stats.totalConnections.toLocaleString('en-IN'), icon: AlertCircle, color: 'orange' },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-white">Admin Dashboard</h1>
        <p className="text-slate-400 mt-2">Welcome back! Here's your platform overview.</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          const colorClass = {
            blue: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
            green: 'bg-green-500/10 text-green-400 border-green-500/20',
            purple: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
            orange: 'bg-orange-500/10 text-orange-400 border-orange-500/20',
          }[stat.color];

          return (
            <div
              key={index}
              className="bg-slate-800 border border-slate-700 rounded-lg p-6 hover:border-slate-600 transition"
            >
              <div className={`w-12 h-12 rounded-lg flex items-center justify-center mb-4 ${colorClass}`}>
                <Icon size={24} />
              </div>
              <p className="text-slate-400 text-sm font-medium">{stat.label}</p>
              <p className="text-2xl font-bold text-white mt-2">{stat.value}</p>
            </div>
          );
        })}
      </div>

      {/* Recent Users Table */}
      <div className="bg-slate-800 border border-slate-700 rounded-lg overflow-hidden">
        <div className="p-6 border-b border-slate-700">
          <h2 className="text-lg font-semibold text-white">Recent Users</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-700 bg-slate-700/50">
                <th className="px-6 py-3 text-left text-sm font-semibold text-slate-300">Name</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-slate-300">Email</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-slate-300">Role</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-slate-300">Joined</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-slate-300">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.recentUsers.map((user: any) => (
                <tr
                  key={user.id}
                  className="border-b border-slate-700 hover:bg-slate-700/30 transition"
                >
                  <td className="px-6 py-4 text-sm font-medium text-white">{user.name}</td>
                  <td className="px-6 py-4 text-sm text-slate-400">{user.email}</td>
                  <td className="px-6 py-4 text-sm">
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-semibold ${
                        user.role === 'TRADER'
                          ? 'bg-blue-500/20 text-blue-300'
                          : 'bg-purple-500/20 text-purple-300'
                      }`}
                    >
                      {user.role}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-400">{new Date(user.createdAt).toLocaleDateString()}</td>
                  <td className="px-6 py-4 text-sm">
                    <span
                      className="px-3 py-1 rounded-full text-xs font-semibold bg-green-500/20 text-green-300"
                    >
                      Active
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-800 border border-slate-700 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-white mb-4">Revenue</h3>
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-slate-400">Total Monthly Revenue</span>
              <span className="text-white font-semibold">₹{data.stats.monthlyRevenue.toLocaleString('en-IN')}</span>
            </div>
            <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-500 to-cyan-400"
                style={{ width: `${Math.min(100, (data.stats.activeSubscriptions / Math.max(1, data.stats.totalSubscriptions)) * 100)}%` }}
              ></div>
            </div>
            <div className="flex justify-between items-center pt-4 border-t border-slate-700">
              <span className="text-slate-400">Active Subscriptions</span>
              <span className="text-white font-semibold">{data.stats.activeSubscriptions}</span>
            </div>
          </div>
        </div>

        <div className="bg-slate-800 border border-slate-700 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-white mb-4">Broker Connections by Status</h3>
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-slate-400">Total Connections</span>
              <span className="text-white font-semibold">{data.stats.totalConnections}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-400">Active Connections</span>
              <span className="text-green-400 font-semibold">{data.stats.activeConnections}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-400">Inactive Connections</span>
              <span className="text-red-400 font-semibold">{Math.max(0, data.stats.totalConnections - data.stats.activeConnections)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
