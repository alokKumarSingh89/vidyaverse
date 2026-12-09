import Link from 'next/link';

import { BookOpen, ChevronRight, CircleCheck, CircleMinus } from 'lucide-react';

import type { CurriculumSummary } from '@/lib/auth/curriculum.types';

interface Props {
  readonly items: readonly CurriculumSummary[];
  readonly search?: string;
}

function CurriculumStatus({ status }: { readonly status: CurriculumSummary['status'] }) {
  const active = status === 'ACTIVE';

  return (
    <span
      className={[
        'inline-flex w-fit items-center gap-1.5 rounded-md px-2 py-1',
        'text-xs font-medium',
        active ? 'bg-success-soft text-success' : 'bg-surface-muted text-muted',
      ].join(' ')}
    >
      {active ? (
        <CircleCheck size={13} aria-hidden="true" />
      ) : (
        <CircleMinus size={13} aria-hidden="true" />
      )}

      {status.replaceAll('_', ' ')}
    </span>
  );
}

export function CurriculumTable({ items, search = '' }: Props) {
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center px-4 py-12 text-center">
        <span
          aria-hidden="true"
          className="grid size-12 place-items-center rounded-xl bg-primary-soft text-primary"
        >
          <BookOpen size={24} />
        </span>

        <h3 className="mt-4 text-base font-semibold text-heading">No curricula found</h3>

        <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">
          {search
            ? 'No curricula match your search. Try another name or code.'
            : 'There are no curricula matching this request.'}
        </p>

        {search && (
          <Link href="/curricula" className="vv-button-secondary mt-4">
            Clear search
          </Link>
        )}
      </div>
    );
  }

  return (
    <table
      aria-label="Curriculum catalog"
      className="block w-full min-w-0 text-left text-sm lg:table"
    >
      <thead className="sr-only lg:not-sr-only lg:table-header-group">
        <tr className="border-y border-line bg-surface-muted text-xs text-muted">
          <th scope="col" className="px-5 py-3 font-semibold">
            Curriculum
          </th>

          <th scope="col" className="px-5 py-3 font-semibold">
            Code
          </th>

          <th scope="col" className="px-5 py-3 font-semibold">
            Catalog status
          </th>

          <th scope="col" className="px-5 py-3 text-right font-semibold">
            Actions
          </th>
        </tr>
      </thead>

      <tbody className="grid gap-3 p-3 lg:table-row-group lg:divide-y lg:divide-line lg:p-0">
        {items.map((item) => {
          const href = `/curricula/${encodeURIComponent(item.id)}/versions`;

          return (
            <tr
              key={item.id}
              className={[
                'grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-3',
                'rounded-xl border border-line p-4',
                'transition-colors duration-150 hover:bg-canvas',
                'lg:table-row lg:rounded-none lg:border-0 lg:p-0',
                'motion-reduce:transition-none',
              ].join(' ')}
            >
              <td className="col-span-2 min-w-0 lg:table-cell lg:px-5 lg:py-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary"
                  >
                    <BookOpen size={19} />
                  </span>

                  <Link
                    href={href}
                    className="min-w-0 wrap-anywhere font-medium text-heading hover:text-primary hover:underline"
                  >
                    {item.name}
                  </Link>
                </div>
              </td>

              <td className="min-w-0 lg:table-cell lg:px-5 lg:py-4">
                <span aria-hidden="true" className="mb-1 block text-xs text-muted lg:hidden">
                  Code
                </span>

                <span className="wrap-anywhere text-sm text-muted">{item.code}</span>
              </td>

              <td className="min-w-0 lg:table-cell lg:px-5 lg:py-4">
                <span aria-hidden="true" className="mb-1 block text-xs text-muted lg:hidden">
                  Status
                </span>

                <CurriculumStatus status={item.status} />
              </td>

              <td className="col-span-2 border-t border-line pt-3 lg:table-cell lg:border-0 lg:px-5 lg:py-4">
                <Link
                  href={href}
                  aria-label={`View versions of ${item.name}`}
                  className="flex min-h-10 items-center justify-between gap-2 text-sm font-medium text-primary hover:underline lg:justify-end"
                >
                  View versions
                  <ChevronRight size={16} aria-hidden="true" className="shrink-0" />
                </Link>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
