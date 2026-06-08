'use client';

import { FollowerTradingPanel } from '@/components/trading/client/FollowerTradingPanel';

export default function ClientBrokerPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Broker Connection</h1>
        <p className="mt-2 text-slate-400">
          Connect through the broker&apos;s secure login. Retail clients never enter API keys here.
        </p>
      </div>

      <FollowerTradingPanel />
    </div>
  );
}
