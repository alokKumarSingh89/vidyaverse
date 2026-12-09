import type { ReactNode } from 'react';
import { Search } from 'lucide-react';

interface Props {
  readonly title: string;
  readonly description: string;
  readonly actions?: ReactNode;
}

export function AdminEmptyState({ title, description, actions }: Props) {
  return (
    <div className="flex flex-col items-center px-4 py-12 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500">
        <Search size={20} aria-hidden="true" />
      </div>

      <h2 className="text-sm font-semibold text-heading">{title}</h2>

      <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>

      {actions && <div className="mt-4">{actions}</div>}
    </div>
  );
}
