'use client';

import {
  AlertCircle,
  CheckCircle2,
  Inbox,
  LoaderCircle,
} from 'lucide-react';

import { Button } from './button';

type FeedbackStatus = 'loading' | 'empty' | 'error' | 'success';

interface FeedbackStateProps {
  status: FeedbackStatus;
  title: string;
  description?: string;
  retryLabel?: string;
  onRetry?: () => void;
}

const icons = {
  loading: LoaderCircle,
  empty: Inbox,
  error: AlertCircle,
  success: CheckCircle2,
};

const colors: Record<FeedbackStatus, string> = {
  loading: 'text-primary',
  empty: 'text-muted',
  error: 'text-danger',
  success: 'text-success',
};

export function FeedbackState({
  status,
  title,
  description,
  retryLabel = 'Try again',
  onRetry,
}: Readonly<FeedbackStateProps>) {
  const Icon = icons[status];

  return (
    <div className="vv-marketing-card text-center">
      <div
        role={status === 'error' ? 'alert' : 'status'}
        aria-busy={status === 'loading'}
        className="flex flex-col items-center gap-3"
      >
        <Icon
          size={32}
          aria-hidden="true"
          className={[
            colors[status],
            status === 'loading'
              ? 'motion-safe:animate-spin'
              : '',
          ].join(' ')}
        />

        <p className="font-semibold text-heading">{title}</p>

        {description && (
          <p className="max-w-md text-sm text-muted">
            {description}
          </p>
        )}
      </div>

      {status === 'error' && onRetry && (
        <Button
          variant="secondary"
          className="mt-4"
          onClick={onRetry}
        >
          {retryLabel}
        </Button>
      )}
    </div>
  );
}
