import type { EditablePermission } from './role-permission.types';

export type PermissionFilter = 'all' | 'assigned' | 'available' | 'changed';

export interface PermissionGroup {
  readonly key: string;
  readonly label: string;
  readonly items: readonly EditablePermission[];
}

interface FilterPermissionsInput {
  readonly permissions: readonly EditablePermission[];
  readonly selected: readonly string[];
  readonly original: readonly string[];
  readonly search: string;
  readonly filter: PermissionFilter;
}

const groupLabels: Record<string, string> = {
  curriculum: 'Curriculum',
  'identity.user': 'User management',
  'identity.role': 'Role management',
  'identity.permission': 'Permission management',
  'identity.session': 'Session management',
  'identity.audit': 'Security audit',
  'identity.profile': 'Profile management',
  learning: 'Learning',
  guardian: 'Guardian management',
};

export function getPermissionGroup(code: string): string {
  const parts = code.split('.');

  if (parts[0] === 'identity' && parts[1]) {
    return parts.slice(0, 2).join('.');
  }

  return parts[0] || 'other';
}

export function groupEditorPermissions({
  permissions,
  selected,
  original,
  search,
  filter,
}: FilterPermissionsInput): PermissionGroup[] {
  const selectedSet = new Set(selected);
  const originalSet = new Set(original);
  const query = search.trim().toLowerCase();

  const groups = new Map<string, EditablePermission[]>();

  for (const permission of permissions) {
    const assigned = selectedSet.has(permission.code);

    const changed = assigned !== originalSet.has(permission.code);

    if (filter === 'assigned' && !assigned) continue;

    if (filter === 'available' && assigned) continue;

    if (filter === 'changed' && !changed) continue;

    const matches = [permission.code, permission.name, permission.description ?? ''].some((value) =>
      value.toLowerCase().includes(query),
    );

    if (!matches) continue;

    const key = getPermissionGroup(permission.code);

    groups.set(key, [...(groups.get(key) ?? []), permission]);
  }

  return [...groups.entries()]
    .map(([key, items]) => ({
      key,
      label: groupLabels[key] ?? key.replaceAll('.', ' '),
      items: [...items].sort((first, second) => first.name.localeCompare(second.name)),
    }))
    .sort((first, second) => first.label.localeCompare(second.label));
}
