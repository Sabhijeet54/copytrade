'use client';

import { useState } from 'react';

interface UserActionsProps {
  userId: string;
  name: string;
  onChanged?: () => void;
}

// Admin actions for a client/master: reset password, delete account.
export function UserActions({ userId, name, onChanged }: UserActionsProps) {
  const [mode, setMode] = useState<'idle' | 'reset' | 'delete'>('idle');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const reset = () => {
    setMode('idle');
    setNewPassword('');
    setError('');
  };

  const submitReset = async () => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to reset password');
      setMessage('Password reset. Share the new password with the user.');
      reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset password');
    } finally {
      setBusy(false);
    }
  };

  const submitDelete = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/admin/users/${userId}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete user');
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete user');
      setBusy(false);
    }
  };

  if (mode === 'reset') {
    return (
      <div className="flex flex-col gap-2 min-w-[220px]">
        <input
          type="text"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="New password (8+, upper, lower, number)"
          className="rounded border border-slate-600 bg-slate-900 px-2 py-1 text-sm text-white"
        />
        <div className="flex gap-2">
          <button
            onClick={submitReset}
            disabled={busy || !newPassword}
            className="rounded bg-blue-600 px-3 py-1 text-xs text-white disabled:opacity-50"
          >
            Save
          </button>
          <button onClick={reset} disabled={busy} className="rounded bg-slate-700 px-3 py-1 text-xs text-white">
            Cancel
          </button>
        </div>
        {error && <p className="text-xs text-red-400">{error}</p>}
      </div>
    );
  }

  if (mode === 'delete') {
    return (
      <div className="flex flex-col gap-2 min-w-[220px]">
        <p className="text-xs text-red-300">
          Delete {name} and all their data? This cannot be undone.
        </p>
        <div className="flex gap-2">
          <button
            onClick={submitDelete}
            disabled={busy}
            className="rounded bg-red-600 px-3 py-1 text-xs text-white disabled:opacity-50"
          >
            {busy ? 'Deleting...' : 'Yes, delete'}
          </button>
          <button onClick={reset} disabled={busy} className="rounded bg-slate-700 px-3 py-1 text-xs text-white">
            Cancel
          </button>
        </div>
        {error && <p className="text-xs text-red-400">{error}</p>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex gap-2">
        <button
          onClick={() => {
            setMessage('');
            setMode('reset');
          }}
          className="rounded bg-slate-700 px-3 py-1 text-xs text-white hover:bg-slate-600"
        >
          Reset password
        </button>
        <button
          onClick={() => setMode('delete')}
          className="rounded bg-red-700 px-3 py-1 text-xs text-white hover:bg-red-600"
        >
          Delete
        </button>
      </div>
      {message && <p className="text-xs text-green-400">{message}</p>}
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}
