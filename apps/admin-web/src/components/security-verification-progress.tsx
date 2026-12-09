import { LockKeyhole, ShieldCheck } from 'lucide-react';

interface Props {
  readonly step: 1 | 2;
}

export function SecurityVerificationProgress({ step }: Props) {
  const Icon = step === 1 ? LockKeyhole : ShieldCheck;

  return (
    <div className="mb-5 space-y-3">
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
          <Icon size={20} aria-hidden="true" />
        </span>

        <div className="min-w-0">
          <p className="text-sm font-semibold text-heading">
            {step === 1 ? 'Password verification' : 'Email verification'}
          </p>

          <p className="text-xs text-muted">Step {step} of 2</p>
        </div>
      </div>

      <div
        role="progressbar"
        aria-label="Security verification progress"
        aria-valuemin={0}
        aria-valuemax={2}
        aria-valuenow={step}
        className="grid grid-cols-2 gap-1.5"
      >
        <span className="h-1 rounded-full bg-primary" />

        <span
          className={['h-1 rounded-full', step === 2 ? 'bg-primary' : 'bg-surface-muted'].join(' ')}
        />
      </div>
    </div>
  );
}
