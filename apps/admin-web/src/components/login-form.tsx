'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';

import { ArrowRight, Eye, EyeOff, LoaderCircle, LockKeyhole } from 'lucide-react';

export function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (pending) return;

    setPending(true);
    setError('');

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      if (!response.ok) {
        const result = await response.json();

        setError(typeof result.message === 'string' ? result.message : 'Unable to sign in');

        return;
      }

      setPassword('');
      window.location.replace('/');
    } catch {
      setError('Unable to connect. Please try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <div>
        <label htmlFor="email" className="mb-2 block text-sm font-medium text-heading">
          Email address
        </label>

        <input
          id="email"
          type="email"
          autoComplete="username"
          required
          maxLength={254}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="admin-input"
          placeholder="you@example.com"
        />
      </div>

      <div>
        <label htmlFor="password" className="mb-2 block text-sm font-medium text-heading">
          Password
        </label>

        <div className="relative">
          <input
            id="password"
            type={visible ? 'text' : 'password'}
            autoComplete="current-password"
            required
            maxLength={1024}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="admin-input pr-12"
            placeholder="Enter your password"
          />

          <button
            type="button"
            aria-label={visible ? 'Hide password' : 'Show password'}
            onClick={() => setVisible(!visible)}
            className="absolute inset-y-0 right-4 flex items-center text-muted"
          >
            {visible ? <EyeOff size={19} /> : <Eye size={19} />}
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-danger-soft p-3 text-sm text-danger">
          {error}
        </p>
      )}

      <button type="submit" disabled={pending} className="admin-button w-full">
        {pending ? <LoaderCircle size={18} className="animate-spin" /> : <LockKeyhole size={17} />}

        {pending ? 'Signing in...' : 'Sign in securely'}

        {!pending && <ArrowRight size={17} />}
      </button>
    </form>
  );
}
