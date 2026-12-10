import type { HTMLAttributes } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  marketing?: boolean;
}

export function Card({
  marketing = true,
  className = '',
  ...props
}: Readonly<CardProps>) {
  return (
    <div
      {...props}
      className={[
        marketing ? 'vv-marketing-card' : 'vv-card',
        className,
      ].filter(Boolean).join(' ')}
    />
  );
}
