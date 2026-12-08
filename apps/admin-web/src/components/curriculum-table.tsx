import Link from 'next/link';\n\nimport { BookOpen } from 'lucide-react';

import type { CurriculumSummary } from '@/lib/auth/curriculum.types';

export function CurriculumTable({ items }: { items: readonly CurriculumSummary[] }) {
  if (items.length === 0) {
    return (
      <div className="px-6 py-14 text-center">
        <BookOpen size={36} className="mx-auto text-muted" />

        <h3 className="mt-4 font-semibold text-heading">No curricula found</h3>

        <p className="mt-2 text-sm text-muted">There are no curricula matching this request.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[540px] text-left text-sm">
        <thead className="border-y border-line bg-surface-muted text-xs text-muted">
          <tr>
            <th scope="col" className="px-6 py-4 font-semibold">
              Curriculum
            </th>

            <th scope="col" className="px-6 py-4 font-semibold">
              Code
            </th>

            <th scope="col" className="px-6 py-4 font-semibold">
              Catalog status
            </th>
          </tr>
        </thead>

        <tbody className="divide-y divide-line">
          {items.map((item) => (
            <tr key={item.id} className="hover:bg-canvas">
              <td className="px-6 py-4">
                <div className="flex items-center gap-3">
                  <span className="rounded-xl bg-primary-soft p-2.5 text-primary">
                    <BookOpen size={18} />
                  </span>

                  <Link
                    href={`/curricula/${encodeURIComponent(item.id)}/versions`}
                    className="font-medium text-primary hover:underline"
                  >
                    {item.name}
                  </Link>
                </div>
              </td>

              <td className="px-6 py-4 text-muted">{item.code}</td>

              <td className="px-6 py-4">
                <span
                  className={[
                    'inline-flex rounded-full px-3 py-1 text-xs font-medium',
                    item.status === 'ACTIVE'
                      ? 'bg-success-soft text-success'
                      : 'bg-surface-muted text-muted',
                  ].join(' ')}
                >
                  {item.status.replaceAll('_', ' ')}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
