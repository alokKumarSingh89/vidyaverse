'use client';

import { useId } from 'react';

interface OtpInputProps {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly disabled?: boolean;
  readonly invalid?: boolean;
}

export function OtpInput({ value, onChange, disabled = false, invalid = false }: OtpInputProps) {
  const id = useId();

  return (
    <div role="group" aria-label="Verification code" className="admin-otp-group">
      <label htmlFor={id} className="sr-only">
        Six-digit verification code
      </label>

      <div className="admin-otp-control">
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          value={value}
          disabled={disabled}
          aria-invalid={invalid}
          className="admin-otp-native"
          onChange={(event) => {
            onChange(event.target.value.replace(/[^0-9]/g, '').slice(0, 6));
          }}
        />

        <div
          aria-hidden="true"
          className="admin-otp-boxes"
          data-invalid={invalid}
          data-disabled={disabled}
        >
          {Array.from({ length: 6 }, (_, index) => (
            <span
              key={index}
              className="admin-otp-box"
              data-active={index === Math.min(value.length, 5)}
              data-filled={Boolean(value[index])}
            >
              {value[index] ?? ''}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
