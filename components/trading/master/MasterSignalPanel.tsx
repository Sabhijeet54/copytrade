'use client';

import { useState } from 'react';

interface SignalFormData {
  symbol: string;
  side: 'BUY' | 'SELL';
  quantity: number;
  limitPrice?: number;
  stopLoss?: number;
  target?: number;
  notes?: string;
}

export function MasterSignalPanel() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [formData, setFormData] = useState<SignalFormData>({
    symbol: '',
    side: 'BUY',
    quantity: 1,
  });

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(false);

    try {
      const payload = {
        symbol: formData.symbol.toUpperCase(),
        side: formData.side,
        quantity: parseInt(formData.quantity.toString()),
        ...(formData.limitPrice && { limitPrice: parseFloat(formData.limitPrice.toString()) }),
        ...(formData.stopLoss && { stopLoss: parseFloat(formData.stopLoss.toString()) }),
        ...(formData.target && { target: parseFloat(formData.target.toString()) }),
        ...(formData.notes && { notes: formData.notes }),
      };

      const response = await fetch('/api/signals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to send signal');
      }

      setSuccess(true);
      setFormData({ symbol: '', side: 'BUY', quantity: 1 });

      // Clear success message after 3 seconds
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-lg p-6">
      <h2 className="text-xl font-semibold text-white mb-4">Broadcast Trade Signal</h2>
      <p className="text-slate-400 text-sm mb-6">Send a live signal to all your followers. Orders will auto-execute on their accounts.</p>

      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-md border border-red-900 bg-red-950 p-3 text-red-200 text-sm">
            {error}
          </div>
        )}

        {success && (
          <div className="rounded-md border border-green-900 bg-green-950 p-3 text-green-200 text-sm">
            ✓ Signal sent to {formData.symbol} followers!
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          {/* Symbol */}
          <div>
            <label className="block text-slate-300 text-sm font-medium mb-2">
              Ticker Symbol <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              placeholder="SBIN, INFY, RELIANCE..."
              value={formData.symbol}
              onChange={(e) =>
                setFormData({ ...formData, symbol: e.target.value })
              }
              required
              maxLength={10}
              className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Side */}
          <div>
            <label className="block text-slate-300 text-sm font-medium mb-2">
              Direction <span className="text-red-400">*</span>
            </label>
            <select
              value={formData.side}
              onChange={(e) =>
                setFormData({ ...formData, side: e.target.value as 'BUY' | 'SELL' })
              }
              className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="BUY">BUY</option>
              <option value="SELL">SELL</option>
            </select>
          </div>
        </div>

        {/* Quantity */}
        <div>
          <label className="block text-slate-300 text-sm font-medium mb-2">
            Quantity <span className="text-red-400">*</span>
          </label>
          <input
            type="number"
            min="1"
            value={formData.quantity}
            onChange={(e) =>
              setFormData({ ...formData, quantity: parseInt(e.target.value) || 1 })
            }
            required
            className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Optional Fields */}
        <div className="grid grid-cols-3 gap-3">
          {/* Limit Price */}
          <div>
            <label className="block text-slate-300 text-sm font-medium mb-2">
              Entry Price
            </label>
            <input
              type="number"
              step="0.01"
              placeholder="Optional"
              value={formData.limitPrice || ''}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  limitPrice: e.target.value ? parseFloat(e.target.value) : undefined,
                })
              }
              className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Stop Loss */}
          <div>
            <label className="block text-slate-300 text-sm font-medium mb-2">
              Stop Loss
            </label>
            <input
              type="number"
              step="0.01"
              placeholder="Optional"
              value={formData.stopLoss || ''}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  stopLoss: e.target.value ? parseFloat(e.target.value) : undefined,
                })
              }
              className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Target */}
          <div>
            <label className="block text-slate-300 text-sm font-medium mb-2">
              Target
            </label>
            <input
              type="number"
              step="0.01"
              placeholder="Optional"
              value={formData.target || ''}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  target: e.target.value ? parseFloat(e.target.value) : undefined,
                })
              }
              className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Notes */}
        <div>
          <label className="block text-slate-300 text-sm font-medium mb-2">
            Trade Notes
          </label>
          <textarea
            placeholder="Add reasoning or context for this trade..."
            value={formData.notes || ''}
            onChange={(e) =>
              setFormData({ ...formData, notes: e.target.value })
            }
            maxLength={1000}
            rows={3}
            className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
          />
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-green-600 hover:bg-green-700 disabled:bg-slate-600 text-white font-semibold py-3 rounded-lg transition"
        >
          {loading ? 'Sending Signal...' : '📡 Broadcast Signal'}
        </button>
      </form>
    </div>
  );
}
