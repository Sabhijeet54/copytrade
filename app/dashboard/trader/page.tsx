'use client';

import { MasterBrokerTerminal } from '@/components/trading/master/MasterBrokerTerminal';
import { MasterSignalPanel } from '@/components/trading/master/MasterSignalPanel';
import { useEffect, useState } from 'react';

export default function TraderDashboard() {
  const [traders, setTraders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    try {
      const response = await fetch('/api/signals?status=ACTIVE');
      if (response.ok) {
        const data = await response.json();
        setTraders(data.signals || []);
      }
    } catch (err) {
      console.error('Failed to fetch traders:', err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Master Terminal</h1>
        <p className="mt-2 text-slate-400">
          Configure Zerodha credentials and broadcast live copy signals to followers.
        </p>
      </div>

      {/* Step 1: Setup Credentials */}
      <MasterBrokerTerminal />

      {/* Step 2: Broadcast Signals */}
      <MasterSignalPanel />

      {/* Active Signals */}
      <div className="bg-slate-800 border border-slate-700 rounded-lg p-6">
        <h2 className="text-xl font-semibold text-white mb-4">Active Signals</h2>
        {loading ? (
          <p className="text-slate-400">Loading...</p>
        ) : traders.length === 0 ? (
          <p className="text-slate-400">No active signals. Create one above!</p>
        ) : (
          <div className="space-y-2">
            {traders.map((signal) => (
              <div key={signal.id} className="flex justify-between bg-slate-700/40 rounded p-3">
                <div>
                  <p className="text-white font-medium">{signal.symbol} {signal.side}</p>
                  <p className="text-slate-400 text-sm">Qty: {signal.quantity}</p>
                </div>
                <span className="text-green-400">Active</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
