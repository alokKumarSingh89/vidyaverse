import type { ReactNode } from 'react';

interface AdminSectionProps {
  readonly title: string;
  readonly description?: string;
  readonly actions?: ReactNode;
  readonly children: ReactNode;
}

export function AdminSection({ title, description, actions, children }: AdminSectionProps) {
  return (
    <section className="vv-card space-y-4">
      <header className="vv-page-header">
        <div className="min-w-0">
          <h2 className="vv-section-title">{title}</h2>

          {description && <p className="vv-description mt-1">{description}</p>}
        </div>

        {actions && <div className="vv-page-actions">{actions}</div>}
      </header>

      <div className="min-w-0">{children}</div>
    </section>
  );
}
