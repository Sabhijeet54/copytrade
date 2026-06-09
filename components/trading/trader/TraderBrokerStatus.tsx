'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle, XCircle, RefreshCw } from 'lucide-react';

type BrokerStatus = {
  connected: boolean;
  brokerType?: string;
  brokerUserId?: string;
  balance?: number;
  marginAvailable?: number;
  holdings?: number;
  positions?: number;
  connectedClients?: number;
};

export function TraderBrokerStatus() {
  const [status, setStatus] = useState<BrokerStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    refreshStatus();
  }, []);

  async function refreshStatus() {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch('/api/v1/trader/broker');
      if (!response.ok) throw new Error('Failed to fetch broker status');

      const data = await response.json();
      setStatus(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load status');
    } finally {
      setLoading(false);
    }
  }

  async function handleConnect() {
    try {
      setError(null);
      const response = await fetch('/api/v1/auth/broker/start', {
        method: 'POST',
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error);

      window.location.href = data.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to connect');
    }
  }

  if (loading) {
    return (
      <div className="bg-slate-800 border border-slate-700 rounded-lg p-6">
        <div className="animate-pulse flex items-center space-x-3">
          <div className="h-4 w-4 bg-slate-600 rounded-full"></div>
          <span className="text-slate-300">Loading broker status...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Status Card */}
      <div className="bg-slate-800 border border-slate-700 rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold text-white flex items-center gap-2">
            {status?.connected ? (
              <>
                <CheckCircle className="text-green-500" size={24} />
                <span>Zerodha Connected</span>
              </>
            ) : (
              <>
                <XCircle className="text-red-500" size={24} />
                <span>Not Connected</span>
              </>
            )}
          </h2>
          <button
            onClick={refreshStatus}
            disabled={loading}
            className="p-2 hover:bg-slate-700 rounded-lg transition"
          >
            <RefreshCw size={18} className="text-slate-400" />
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-900/20 border border-red-500/30 rounded-lg flex gap-2">
            <AlertCircle size={18} className="text-red-400 flex-shrink-0 mt-0.5" />
            <p className="text-red-300 text-sm">{error}</p>
          </div>
        )}

        {status?.connected ? (
          <>
            {/* Connected Info */}
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div className="bg-slate-700/50 p-3 rounded-lg">
                <p className="text-slate-400 text-sm">Broker User</p>
                <p className="text-white font-mono text-sm mt-1">{status.brokerUserId}</p>
              </div>
              <div className="bg-slate-700/50 p-3 rounded-lg">
                <p className="text-slate-400 text-sm">Broker</p>
                <p className="text-white font-semibold text-sm mt-1">{status.brokerType}</p>
              </div>
            </div>

            {/* Balance & Margin */}
            {status.balance !== undefined && (
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div className="bg-slate-700/50 p-3 rounded-lg">
                  <p className="text-slate-400 text-sm">Total Balance</p>
                  <p className="text-white font-semibold text-lg mt-1">
                    ₹{(status.balance || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                  </p>
                </div>
                <div className="bg-slate-700/50 p-3 rounded-lg">
                  <p className="text-slate-400 text-sm">Available Margin</p>
                  <p className="text-green-400 font-semibold text-lg mt-1">
                    ₹{(status.marginAvailable || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                  </p>
                </div>
              </div>
            )}

            {/* Holdings & Positions */}
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-slate-700/50 p-3 rounded-lg">
                <p className="text-slate-400 text-sm">Holdings</p>
                <p className="text-white font-semibold text-lg mt-1">{status.holdings || 0}</p>
              </div>
              <div className="bg-slate-700/50 p-3 rounded-lg">
                <p className="text-slate-400 text-sm">Positions</p>
                <p className="text-white font-semibold text-lg mt-1">{status.positions || 0}</p>
              </div>
              <div className="bg-slate-700/50 p-3 rounded-lg">
                <p className="text-slate-400 text-sm">Connected Clients</p>
                <p className="text-blue-400 font-semibold text-lg mt-1">{status.connectedClients || 0}</p>
              </div>
            </div>

            {/* Actions */}
            <div className="mt-4 pt-4 border-t border-slate-700 flex gap-2">
              <button
                onClick={handleConnect}
                className="flex-1 px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-lg transition text-sm font-medium"
              >
                Reconnect Account
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="text-slate-400 mb-4">
              Connect your Zerodha account to start copy trading. Your orders will automatically copy to assigned clients.
            </p>
            <button
              onClick={handleConnect}
              disabled={loading}
              className="w-full px-4 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-600 text-white rounded-lg transition font-semibold"
            >
              Connect Zerodha Account
            </button>
          </>
        )}
      </div>

      {/* Info Box */}
      <div className="bg-blue-900/20 border border-blue-500/30 rounded-lg p-4">
        <h3 className="text-blue-300 font-semibold mb-2 flex items-center gap-2">
          <AlertCircle size={16} />
          How It Works
        </h3>
        <ul className="text-blue-200 text-sm space-y-1">
          <li>• When you place orders in Zerodha, we detect them automatically</li>
          <li>• Orders copy to all your assigned clients</li>
          <li>• Clients need to connect their own Zerodha account</li>
          <li>• No manual signals or broadcasting needed</li>
        </ul>
      </div>
    </div>
  );
}
