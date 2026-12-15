'use client';

import { useState } from 'react';

// Any logged-in user (admin included) changes their own password.
export function ChangeOwnPasswordForm() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');

    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setBusy(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to change password');
      setMessage('Password changed successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to change password');
    } finally {
      setBusy(false);
    }
  };

  const inputClass =
    'w-full rounded-lg border border-slate-600 bg-slate-900 px-4 py-3 text-white outline-none focus:border-blue-500';

  return (
    <form onSubmit={submit} className="space-y-4">
      <input type="password" autoComplete="current-password" placeholder="Current password"
        value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className={inputClass} />
      <input type="password" autoComplete="new-password" placeholder="New password (8+, upper, lower, number)"
        value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={inputClass} />
      <input type="password" autoComplete="new-password" placeholder="Confirm new password"
        value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={inputClass} />
      <button type="submit" disabled={busy || !currentPassword || !newPassword || !confirmPassword}
        className="rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
        {busy ? 'Saving...' : 'Change Password'}
      </button>
      {message && <p className="text-sm text-green-400">{message}</p>}
      {error && <p className="text-sm text-red-400">{error}</p>}
    </form>
  );
}
