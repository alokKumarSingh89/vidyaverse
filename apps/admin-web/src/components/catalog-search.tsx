import Link from 'next/link';

import { Search } from 'lucide-react';

interface Props {
  readonly action: string;
  readonly search: string;
  readonly placeholder: string;
}

export function CatalogSearch({
  action,
  search,
  placeholder,
}: Props) {
  return (
    <form
      action={action}
      method="GET"
      className="admin-panel flex flex-wrap items-end gap-3 p-4"
    >
      <label className="min-w-0 flex-1 space-y-2">
        <span className="text-sm font-medium text-heading">
          Search
        </span>

        <div className="relative">
          <Search
            size={18}
            className="absolute top-3 left-3 text-muted"
            aria-hidden="true"
          />

          <input
            name="search"
            defaultValue={search}
            maxLength={100}
            placeholder={placeholder}
            className="admin-input w-full pl-10"
          />
        </div>
      </label>

      <button
        type="submit"
        className="admin-button"
      >
        Search
      </button>

      {search && (
        <Link
          href={action}
          className="admin-secondary-button"
        >
          Clear
        </Link>
      )}
    </form>
  );
}
