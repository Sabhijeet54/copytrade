'use client';

import { TraderBrokerStatus } from '@/components/trading/trader/TraderBrokerStatus';

export default function TraderDashboard() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Copy Trading Dashboard</h1>
        <p className="mt-2 text-slate-400">
          Connect your Zerodha account and start copy trading. Your orders will automatically copy to all assigned clients.
        </p>
      </div>

      {/* Broker Status Section */}
      <TraderBrokerStatus />

      {/* Coming Soon: Trading Activity Log */}
      <div className="bg-slate-800 border border-slate-700 rounded-lg p-6">
        <h2 className="text-xl font-semibold text-white mb-4">Recent Activity</h2>
        <p className="text-slate-400">Order execution logs and client tracking will appear here</p>
      </div>
    </div>
  );
}
