'use client';

import { useState } from 'react';

import { ChevronDown, Search, SearchX } from 'lucide-react';

import type { EditablePermission } from '@/lib/auth/role-permission.types';

import { groupEditorPermissions, type PermissionFilter } from '@/lib/auth/permission-editor.utils';

interface PermissionSelectorProps {
  readonly permissions: readonly EditablePermission[];
  readonly selected: readonly string[];
  readonly original: readonly string[];
  readonly onToggle: (code: string) => void;
  readonly disabled?: boolean;
}

const filters: readonly {
  value: PermissionFilter;
  label: string;
}[] = [
  { value: 'all', label: 'All' },
  { value: 'assigned', label: 'Assigned' },
  { value: 'available', label: 'Available' },
  { value: 'changed', label: 'Changed' },
];

export function PermissionSelector({
  permissions,
  selected,
  original,
  onToggle,
  disabled = false,
}: PermissionSelectorProps) {
  const [search, setSearch] = useState('');

  const [filter, setFilter] = useState<PermissionFilter>('all');

  const [collapsed, setCollapsed] = useState<readonly string[]>([]);

  const selectedSet = new Set(selected);
  const originalSet = new Set(original);

  const groups = groupEditorPermissions({
    permissions,
    selected,
    original,
    search,
    filter,
  });

  function toggleGroup(key: string) {
    setCollapsed((previous) =>
      previous.includes(key) ? previous.filter((item) => item !== key) : [...previous, key],
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="vv-search relative">
          <Search
            size={16}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
          />

          <input
            type="search"
            aria-label="Search permissions"
            placeholder="Search permissions..."
            className="vv-input pl-9"
            value={search}
            disabled={disabled}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <div
          role="group"
          aria-label="Filter permissions"
          className="flex max-w-full flex-wrap gap-1 rounded-lg bg-surface-muted p-1"
        >
          {filters.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={filter === item.value}
              disabled={disabled}
              onClick={() => setFilter(item.value)}
              className={[
                'min-h-9 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                filter === item.value
                  ? 'bg-surface text-primary shadow-card'
                  : 'text-muted hover:text-heading',
              ].join(' ')}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {groups.length === 0 && (
        <div className="vv-card flex flex-col items-center gap-3 py-10 text-center">
          <SearchX size={28} className="text-muted" aria-hidden="true" />

          <p className="text-sm font-medium text-heading">No matching permissions.</p>

          <button
            type="button"
            className="vv-button-secondary"
            onClick={() => {
              setSearch('');
              setFilter('all');
            }}
          >
            Clear filters
          </button>
        </div>
      )}

      <div className="admin-permission-grid">
        {groups.map((group) => {
          const expanded =
            !collapsed.includes(group.key) || Boolean(search.trim()) || filter !== 'all';

          const assignedCount = group.items.filter((item) => selectedSet.has(item.code)).length;

          return (
            <section key={group.key} className="vv-panel overflow-hidden">
              <button
                type="button"
                aria-expanded={expanded}
                disabled={disabled || Boolean(search.trim()) || filter !== 'all'}
                onClick={() => toggleGroup(group.key)}
                className="flex min-h-12 w-full items-center justify-between gap-3 bg-surface-muted px-4 py-3 text-left"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-semibold capitalize text-heading">
                    {group.label}
                  </span>

                  <span className="block text-xs text-muted">
                    {assignedCount} of {group.items.length} visible permissions assigned
                  </span>
                </span>

                <ChevronDown
                  size={16}
                  aria-hidden="true"
                  className={[
                    'shrink-0 text-muted transition-transform motion-reduce:transition-none',
                    expanded ? 'rotate-180' : '',
                  ].join(' ')}
                />
              </button>

              {expanded && (
                <div className="divide-y divide-line px-3">
                  {group.items.map((permission) => {
                    const checked = selectedSet.has(permission.code);

                    const changed = checked !== originalSet.has(permission.code);

                    return (
                      <label key={permission.code} className="admin-permission-row">
                        <input
                          type="checkbox"
                          className="vv-checkbox mt-0.5"
                          checked={checked}
                          disabled={disabled}
                          onChange={() => onToggle(permission.code)}
                        />

                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium text-heading">
                            {permission.name}
                          </span>

                          <span className="block text-xs break-all text-muted">
                            {permission.code}
                          </span>

                          {permission.description && (
                            <span className="mt-1 block text-xs leading-relaxed text-muted">
                              {permission.description}
                            </span>
                          )}
                        </span>

                        {changed && (
                          <span
                            className={[
                              'shrink-0 rounded-md px-2 py-1 text-[11px] font-medium',
                              checked
                                ? 'bg-success-soft text-success'
                                : 'bg-danger-soft text-danger',
                            ].join(' ')}
                          >
                            {checked ? 'Added' : 'Removed'}
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </section>
  );
}
