import type {
  PermissionCatalogItem,
} from './authorization-catalog.types';

export function normalizeCatalogSearch(
  value: string | string[] | undefined,
): string {
  return typeof value === 'string'
    ? value.trim().slice(0, 100)
    : '';
}

export function filterCatalog<
  T extends {
    code: string;
    name: string;
    description: string | null;
  },
>(
  items: readonly T[],
  search: string,
): T[] {
  const query = search.trim().toLowerCase();

  return items.filter((item) => {
    const searchable = [
      item.code,
      item.name,
      item.description ?? '',
    ].join(' ').toLowerCase();

    return searchable.includes(query);
  });
}

export function groupPermissions(
  permissions: readonly PermissionCatalogItem[],
) {
  const groups = new Map<
    string,
    PermissionCatalogItem[]
  >();

  for (const permission of permissions) {
    const segments = permission.code.split('.');

    const group =
      segments[0] === 'identity'
        ? segments.slice(0, 2).join('.')
        : segments[0];

    const items = groups.get(group) ?? [];

    items.push(permission);

    groups.set(group, items);
  }

  return [...groups.entries()]
    .sort(([first], [second]) =>
      first.localeCompare(second),
    )
    .map(([code, items]) => ({
      code,
      label: code
        .split('.')
        .map((part) =>
          part.charAt(0).toUpperCase() + part.slice(1),
        )
        .join(' '),
      items: [...items].sort((first, second) =>
        first.code.localeCompare(second.code),
      ),
    }));
}
