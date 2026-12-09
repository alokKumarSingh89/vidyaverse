import type { ReactNode } from 'react';

export interface AdminTableColumn<T> {
  readonly key: string;
  readonly label: string;
  readonly align?: 'left' | 'right';
  readonly render: (record: T) => ReactNode;
}

interface Props<T> {
  readonly label: string;
  readonly records: readonly T[];
  readonly columns: readonly AdminTableColumn<T>[];
  readonly getKey: (record: T) => string;
  readonly emptyState: ReactNode;
}

export function AdminDataTable<T>({ label, records, columns, getKey, emptyState }: Props<T>) {
  if (records.length === 0) {
    return <>{emptyState}</>;
  }

  return (
    <>
      <div className="hidden overflow-x-auto lg:block">
        <table aria-label={label} className="w-full border-collapse text-sm">
          <thead className="border-y border-slate-200 bg-slate-50">
            <tr>
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={`whitespace-nowrap px-4 py-3 text-xs font-semibold text-slate-600 ${
                    column.align === 'right' ? 'text-right' : 'text-left'
                  }`}
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200">
            {records.map((record) => (
              <tr key={getKey(record)} className="transition-colors hover:bg-slate-50/70">
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={`px-4 py-3 align-middle ${
                      column.align === 'right' ? 'text-right' : 'text-left'
                    }`}
                  >
                    {column.render(record)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul aria-label={label} className="divide-y divide-slate-200 lg:hidden">
        {records.map((record) => (
          <li key={getKey(record)} className="space-y-3 p-4">
            {columns.map((column, index) => (
              <div key={column.key} className="min-w-0">
                {index !== 0 && (
                  <p className="mb-1 text-xs font-medium text-muted">{column.label}</p>
                )}

                {column.render(record)}
              </div>
            ))}
          </li>
        ))}
      </ul>
    </>
  );
}
