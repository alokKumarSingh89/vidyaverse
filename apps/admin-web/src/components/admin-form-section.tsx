import type { ReactNode } from 'react';

interface Props {
  readonly title: string;
  readonly description?: string;
  readonly children: ReactNode;
}

export function AdminFormSection({ title, description, children }: Props) {
  return (
    <section className="min-w-0 space-y-4">
      <div className="space-y-1">
        <h2 className="text-base font-semibold text-heading">{title}</h2>

        {description && <p className="vv-help-text">{description}</p>}
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">{children}</div>
    </section>
  );
}
