'use client';

import { useEffect, useState } from 'react';

type BrokerStatus = {
  user: {
    name: string;
    email: string;
  };
  broker: {
    id: string;
    brokerType: string;
    brokerUserId: string;
    balance: number;
    isActive: boolean;
    hasValidToken: boolean;
  } | null;
};

type CopiedPosition = {
  id: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  averagePrice: number;
  quantity: number;
  PnL: number;
};

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});

export function FollowerTradingPanel() {
  const [status, setStatus] = useState<BrokerStatus | null>(null);
  const [positions, setPositions] = useState<CopiedPosition[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmStep, setConfirmStep] = useState<1 | 2>(1);

  useEffect(() => {
    void refresh(false);
  }, []);

  async function refresh(live: boolean) {
    try {
      setLoading(true);
      setError(null);

      const [brokerResponse, positionsResponse] = await Promise.all([
        fetch('/api/v1/client/broker'),
        fetch(`/api/v1/client/positions${live ? '?refresh=true' : ''}`),
      ]);

      const brokerPayload = await brokerResponse.json();
      const positionsPayload = await positionsResponse.json();

      if (!brokerResponse.ok) {
        throw new Error(brokerPayload.error || 'Failed to load broker status');
      }

      if (!positionsResponse.ok) {
        throw new Error(positionsPayload.error || 'Failed to load positions');
      }

      setStatus(brokerPayload);
      setPositions(positionsPayload.positions || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load client dashboard');
    } finally {
      setLoading(false);
    }
  }

async function connectBroker() {
  try {
    setBusy('connect');
    setError(null);

    const response = await fetch('/api/v1/auth/broker/start', {
      method: 'POST',
    });

    const payload = await response.json();

    if (!response.ok) {
      throw new Error(payload.error || 'Unable to start broker login');
    }
    console.log('Redirecting to broker login:', payload.url);
    window.location.href = payload.url;

    setBusy(null);
  } catch (err) {
    setError(
      err instanceof Error ? err.message : 'Unable to start broker login'
    );
    setBusy(null);
  }
}

  async function disconnectBroker() {
    try {
      setBusy('disconnect');
      setError(null);

      const response = await fetch('/api/v1/client/broker', { method: 'DELETE' });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.error || 'Unable to disconnect broker');
      }

      await refresh(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to disconnect broker');
    } finally {
      setBusy(null);
    }
  }

  async function emergencyStop() {
    try {
      setBusy('emergency');
      setError(null);

      const response = await fetch('/api/v1/trade/kill-switch', { method: 'POST' });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.error || 'Emergency stop failed');
      }

      setConfirmOpen(false);
      setConfirmStep(1);
      await refresh(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Emergency stop failed');
    } finally {
      setBusy(null);
    }
  }

  const broker = status?.broker;
  const connected = Boolean(broker?.isActive && broker.hasValidToken);

  if (loading && !status) {
    return <div className="rounded-lg border border-slate-700 bg-slate-800 p-6 text-slate-300">Loading...</div>;
  }

  return (
    <div className="space-y-5">
      {error && (
        <div className="rounded-md border border-red-900 bg-red-950 p-3 text-sm text-red-200">
          {error}
        </div>
      )}

      <section className="rounded-lg border border-slate-700 bg-slate-800 p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-white">Broker Connection</h2>
            {connected ? (
              <div className="mt-3 space-y-1">
                <p className="inline-flex animate-pulse rounded-full bg-green-900 px-3 py-1 text-green-300">🟢 API Session Active</p>
                <p className="pt-2 text-green-300">Connected as {broker?.brokerUserId || status?.user.name}</p>
                <p className="text-sm text-slate-400">
                  Broker: {broker?.brokerType.replace('_', ' ')}
                </p>
                <p className="text-sm text-slate-300">
                  Available Margin: <span className="font-semibold text-white">{currency.format(broker?.balance || 0)}</span>
                </p>
              </div>
            ) : (
              <p className="mt-3 text-red-300">Connection Status: Disconnected ❌</p>
            )}
          </div>

          {connected ? (
            <button
              onClick={disconnectBroker}
              disabled={busy === 'disconnect'}
              className="rounded-md border border-slate-600 px-4 py-3 text-sm font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-60"
            >
              {busy === 'disconnect' ? 'Disconnecting...' : 'Disconnect Account'}
            </button>
          ) : (
            <button
              onClick={connectBroker}
              disabled={Boolean(busy)}
              className="rounded-md bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
            >
              {busy === 'connect' ? 'Redirecting...' : 'Connect Zerodha via Secure Login'}
            </button>
          )}
        </div>
      </section>

      <section className="rounded-lg border border-slate-700 bg-slate-800">
        <div className="flex flex-col gap-3 border-b border-slate-700 p-5 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-white">Copied Active Trades</h2>
            <p className="mt-1 text-sm text-slate-400">Manual refresh updates broker P&L.</p>
          </div>
          <button
            onClick={() => refresh(true)}
            disabled={!connected || Boolean(busy)}
            className="rounded-md border border-slate-600 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Refresh P&L
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead className="bg-slate-900">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-300">Stock Symbol</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-300">Type</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-300">Avg Buy Price</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-300">Quantity</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-300">Live P&L</th>
              </tr>
            </thead>
            <tbody>
              {positions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                    No copied active trades.
                  </td>
                </tr>
              ) : (
                positions.map((position) => (
                  <tr key={position.id} className="border-t border-slate-700">
                    <td className="px-4 py-3 font-semibold text-white">{position.symbol}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded px-2 py-1 text-xs font-bold ${
                          position.side === 'BUY'
                            ? 'bg-green-900 text-green-300'
                            : 'bg-red-900 text-red-300'
                        }`}
                      >
                        {position.side}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-300">{currency.format(position.averagePrice)}</td>
                    <td className="px-4 py-3 text-slate-300">{position.quantity}</td>
                    <td
                      className={`px-4 py-3 font-semibold ${
                        position.PnL >= 0 ? 'text-green-300' : 'text-red-300'
                      }`}
                    >
                      {currency.format(position.PnL)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <button
        onClick={() => {
          setConfirmOpen(true);
          setConfirmStep(1);
        }}
        disabled={!connected || busy === 'emergency'}
        className="w-full rounded-md bg-red-700 px-5 py-4 text-lg font-bold text-white hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {busy === 'emergency' ? 'Exiting...' : '⚠️ Emergency Stop & Exit All Trades'}
      </button>

      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-lg border border-slate-700 bg-slate-900 p-5">
            <h3 className="text-lg font-semibold text-white">Emergency Confirmation</h3>
            {confirmStep === 1 ? (
              <>
                <p className="mt-2 text-sm text-slate-300">
                  This will stop copy trading and place market exit orders for your open positions.
                </p>
                <div className="mt-5 flex gap-3">
                  <button
                    onClick={() => setConfirmOpen(false)}
                    className="flex-1 rounded-md border border-slate-600 px-4 py-2 text-slate-200 hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => setConfirmStep(2)}
                    className="flex-1 rounded-md bg-red-700 px-4 py-2 font-semibold text-white hover:bg-red-600"
                  >
                    Continue
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="mt-2 text-sm text-slate-300">
                  Final confirmation: execute kill switch now?
                </p>
                <div className="mt-5 flex gap-3">
                  <button
                    onClick={() => setConfirmOpen(false)}
                    className="flex-1 rounded-md border border-slate-600 px-4 py-2 text-slate-200 hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={emergencyStop}
                    className="flex-1 rounded-md bg-red-700 px-4 py-2 font-semibold text-white hover:bg-red-600"
                  >
                    Confirm Exit All
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
