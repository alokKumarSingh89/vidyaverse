import Link from 'next/link';

import { Search, X } from 'lucide-react';

interface Props {
  readonly search: string;
}

export function CurriculumSearch({ search }: Props) {
  return (
    <form
      action="/curricula"
      method="GET"
      aria-label="Search curriculum catalog"
      className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto"
    >
      <div className="relative min-w-0 flex-1 sm:w-64">
        <Search
          size={16}
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
        />

        <input
          type="search"
          name="search"
          aria-label="Search curricula"
          defaultValue={search}
          maxLength={100}
          placeholder="Search curricula..."
          className="vv-input w-full min-w-0 pl-9"
        />
      </div>

      <button type="submit" className="vv-button shrink-0">
        Search
      </button>

      {search && (
        <Link
          href="/curricula"
          className="vv-button-secondary shrink-0"
          aria-label="Clear curriculum search"
        >
          <X size={15} aria-hidden="true" />
          Clear
        </Link>
      )}
    </form>
  );
}
