'use client';

import { useState } from 'react';
import { LogOut } from 'lucide-react';

export function LogoutButton() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function logout() {
    setPending(true);
    setError('');

    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: '{}',
      });

      if (!response.ok) {
        setError('Sign out failed. Please retry.');
        return;
      }

      window.location.replace('/login');
    } catch {
      setError('Connection unavailable. Please retry.');
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        disabled={pending}
        onClick={logout}
        className="vv-button-secondary shrink-0"
      >
        <LogOut size={16} aria-hidden="true" />
        {pending ? 'Signing out...' : 'Sign out'}
      </button>

      {error && (
        <p role="alert" className="mt-2 text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
