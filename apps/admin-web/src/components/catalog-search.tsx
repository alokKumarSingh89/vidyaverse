import Link from 'next/link';
import { Search, X } from 'lucide-react';

interface Props {
  readonly action: string;
  readonly search: string;
  readonly placeholder: string;
  readonly embedded?: boolean;
}

export function CatalogSearch({ action, search, placeholder, embedded = false }: Props) {
  return (
    <form
      action={action}
      method="GET"
      aria-label="Search catalog"
      className={embedded ? 'min-w-0' : 'admin-panel min-w-0 p-4'}
    >
      <div className="flex min-w-0 flex-wrap items-end gap-2 sm:gap-3">
        <label className="block w-full min-w-0 sm:w-auto sm:max-w-sm sm:flex-1">
          <span className="mb-1.5 block text-xs font-medium text-heading">Search</span>

          <div className="relative min-w-0">
            <Search
              size={17}
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
            />

            <input
              key={search}
              name="search"
              type="search"
              defaultValue={search}
              maxLength={100}
              placeholder={placeholder}
              className="vv-input w-full min-w-0 pl-9"
            />
          </div>
        </label>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <button type="submit" className="vv-button flex-1 sm:flex-none">
            <Search size={16} aria-hidden="true" />
            Search
          </button>

          {search && (
            <Link href={action} className="vv-button-secondary flex-1 sm:flex-none">
              <X size={15} aria-hidden="true" />
              Clear
            </Link>
          )}
        </div>
      </div>
    </form>
  );
}
