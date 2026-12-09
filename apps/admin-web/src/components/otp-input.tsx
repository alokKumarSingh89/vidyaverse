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
    <div
      role="group"
      aria-label="Verification code"
      className="mx-auto w-full min-w-0 max-w-[320px]"
    >
      <label htmlFor={id} className="sr-only">
        Six-digit verification code
      </label>

      <div className="group relative w-full min-w-0">
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          value={value}
          disabled={disabled}
          aria-invalid={invalid}
          className={[
            'absolute inset-0 z-10',
            'h-full w-full min-w-0',
            'cursor-text border-0 p-0',
            'text-base opacity-0',
            'disabled:cursor-not-allowed',
          ].join(' ')}
          onChange={(event) => {
            if (disabled) return;

            onChange(event.target.value.replace(/[^0-9]/g, '').slice(0, 6));
          }}
        />

        <div
          aria-hidden="true"
          data-invalid={invalid}
          data-disabled={disabled}
          className={[
            'pointer-events-none grid w-full',
            'grid-cols-6 gap-1.5 sm:gap-2',
            'data-[disabled=true]:opacity-60',
          ].join(' ')}
        >
          {Array.from({ length: 6 }, (_, index) => {
            const active = index === Math.min(value.length, 5);

            const filled = Boolean(value[index]);

            return (
              <span
                key={index}
                data-active={active}
                data-filled={filled}
                className={[
                  'grid h-11 min-w-0 place-items-center sm:h-12',
                  'rounded-lg border',
                  'text-lg font-semibold tabular-nums text-heading',
                  'transition-colors duration-150',
                  'motion-reduce:transition-none',
                  filled ? 'bg-primary-soft' : 'bg-surface',
                  invalid ? 'border-danger' : 'border-control-border',
                  active && !disabled
                    ? 'group-focus-within:border-primary group-focus-within:ring-2 group-focus-within:ring-primary/30'
                    : '',
                ].join(' ')}
              >
                {value[index] ?? ''}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
