'use client';

import { useId, useState } from 'react';

import { Eye, EyeOff } from 'lucide-react';

interface AdminPasswordFieldProps {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly disabled?: boolean;
}

export function AdminPasswordField({ value, onChange, disabled = false }: AdminPasswordFieldProps) {
  const id = useId();
  const [visible, setVisible] = useState(false);

  return (
    <div className="vv-field">
      <label htmlFor={id} className="vv-label">
        Current password
      </label>

      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          autoComplete="current-password"
          className="vv-input pr-12"
          required
          maxLength={1024}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        />

        <button
          type="button"
          disabled={disabled}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-controls={id}
          className="absolute inset-y-0 right-1 flex w-10 items-center justify-center rounded-md text-muted hover:text-heading"
          onClick={() => setVisible((previous) => !previous)}
        >
          {visible ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
        </button>
      </div>

      <p className="vv-help-text">Confirm your password to continue this sensitive operation.</p>
    </div>
  );
}
