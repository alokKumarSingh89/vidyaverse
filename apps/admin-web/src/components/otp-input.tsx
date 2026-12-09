'use client';

import { useEffect, useRef, type KeyboardEvent, type ClipboardEvent } from 'react';

interface Props {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly disabled?: boolean;
  readonly invalid?: boolean;
  readonly autoFocus?: boolean;
  readonly label?: string;
}

const OTP_LENGTH = 6;

export function OtpInput({
  value,
  onChange,
  disabled = false,
  invalid = false,
  autoFocus = true,
  label = 'Verification code',
}: Props) {
  const inputs = useRef<Array<HTMLInputElement | null>>([]);

  function focus(index: number) {
    const input = inputs.current[index];

    input?.focus();
    input?.select();
  }

  useEffect(() => {
    if (autoFocus && !disabled) {
      inputs.current[0]?.focus();
    }
  }, [autoFocus, disabled]);

  function update(index: number, raw: string) {
    const digits = raw.replace(/[^0-9]/g, '');

    if (!digits) {
      onChange(value.slice(0, index));
      return;
    }

    if (digits.length >= OTP_LENGTH) {
      onChange(digits.slice(0, OTP_LENGTH));
      focus(OTP_LENGTH - 1);
      return;
    }

    const start = Math.min(index, value.length);

    const next = (value.slice(0, start) + digits + value.slice(start + digits.length)).slice(
      0,
      OTP_LENGTH,
    );

    onChange(next);

    focus(Math.min(start + digits.length, OTP_LENGTH - 1));
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>, index: number) {
    if (event.key === 'Backspace') {
      event.preventDefault();

      if (value[index]) {
        onChange(value.slice(0, index));
      } else if (index > 0) {
        onChange(value.slice(0, index - 1));
        focus(index - 1);
      }

      return;
    }

    if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      focus(index - 1);
    }

    if (event.key === 'ArrowRight' && index < OTP_LENGTH - 1) {
      event.preventDefault();
      focus(index + 1);
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>, index: number) {
    event.preventDefault();

    update(index, event.clipboardData.getData('text'));
  }

  return (
    <div role="group" aria-label={label} className="space-y-3">
      <div className="grid w-full max-w-sm grid-cols-6 gap-2 sm:gap-3">
        {Array.from({ length: OTP_LENGTH }, (_, index) => (
          <input
            key={index}
            ref={(element) => {
              inputs.current[index] = element;
            }}
            type="text"
            inputMode="numeric"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            aria-label={'Digit ' + (index + 1) + ' of 6'}
            aria-invalid={invalid}
            disabled={disabled}
            value={value[index] ?? ''}
            onChange={(event) => update(index, event.target.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            onPaste={(event) => handlePaste(event, index)}
            onFocus={(event) => event.target.select()}
            className={[
              'h-14 w-full min-w-0 rounded-xl border',
              'bg-surface text-center font-mono text-xl font-semibold',
              'text-heading transition-colors duration-150',
              'focus:border-primary focus:ring-2 focus:ring-primary/20',
              'focus:outline-none disabled:opacity-50',
              invalid ? 'border-red-400' : 'border-line-strong',
            ].join(' ')}
          />
        ))}
      </div>

      <p className="text-xs leading-5 text-muted">
        Enter or paste your six-digit verification code.
      </p>
    </div>
  );
}
