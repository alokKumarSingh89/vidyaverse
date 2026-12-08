import {
  USER_ROLES,
  USER_STATUSES,
  type AdminUserSummary,
  type AdminUserDetails,
  type AdminUserPage,
  type AdminUserQuery,
  type AdminUserRole,
  type UserStatus,
  type UserRoleCode,
} from './admin-user.types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isUuid(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}

function isText(value: unknown, maxLength: number): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= maxLength;
}

function isDate(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length <= 40 &&
    /^\d{4}-\d{2}-\d{2}T/.test(value) &&
    Number.isFinite(Date.parse(value))
  );
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

export function isUserStatus(value: unknown): value is UserStatus {
  return typeof value === 'string' && USER_STATUSES.some((status) => status === value);
}

export function isUserRole(value: unknown): value is UserRoleCode {
  return typeof value === 'string' && USER_ROLES.some((role) => role === value);
}

function parseRole(value: unknown): AdminUserRole | null {
  if (!isRecord(value) || !isUserRole(value.code) || !isText(value.name, 200)) {
    return null;
  }

  return {
    code: value.code,
    name: value.name,
  };
}

export function parseAdminUser(value: unknown): AdminUserSummary | null {
  if (
    !isRecord(value) ||
    !isUuid(value.id) ||
    !(value.email === null || isText(value.email, 254)) ||
    !isText(value.displayName, 500) ||
    !isUserStatus(value.status) ||
    !(value.emailVerifiedAt === null || isDate(value.emailVerifiedAt)) ||
    !isDate(value.createdAt) ||
    !isDate(value.updatedAt) ||
    !Array.isArray(value.roles) ||
    value.roles.length > USER_ROLES.length
  ) {
    return null;
  }

  const roles: AdminUserRole[] = [];

  for (const item of value.roles) {
    const role = parseRole(item);

    if (!role || roles.some((existing) => existing.code === role.code)) {
      return null;
    }

    roles.push(role);
  }

  return {
    id: value.id,
    email: value.email,
    displayName: value.displayName,
    status: value.status,
    emailVerifiedAt: value.emailVerifiedAt,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
    roles,
  };
}

export function parseAdminUserPage(value: unknown): AdminUserPage | null {
  if (!isRecord(value) || !Array.isArray(value.items) || !isRecord(value.pagination)) {
    return null;
  }

  const { limit, offset, total, hasMore } = value.pagination;

  if (
    !isCount(limit) ||
    limit < 1 ||
    limit > 100 ||
    !isCount(offset) ||
    offset > 10000 ||
    !isCount(total) ||
    typeof hasMore !== 'boolean' ||
    value.items.length > limit ||
    value.items.length > total
  ) {
    return null;
  }

  const items: AdminUserSummary[] = [];

  for (const item of value.items) {
    const user = parseAdminUser(item);

    if (!user || items.some((existing) => existing.id === user.id)) {
      return null;
    }

    items.push(user);
  }

  if (hasMore !== offset + items.length < total) {
    return null;
  }

  return {
    items,
    pagination: {
      limit,
      offset,
      total,
      hasMore,
    },
  };
}

export function parseAdminUserDetails(value: unknown): AdminUserDetails | null {
  const user = parseAdminUser(value);

  if (
    !user ||
    !isRecord(value) ||
    typeof value.hasCredential !== 'boolean' ||
    !isRecord(value.sessions) ||
    !isRecord(value.devices)
  ) {
    return null;
  }

  const sessions = value.sessions;
  const devices = value.devices;

  if (
    !isCount(sessions.total) ||
    !isCount(sessions.active) ||
    !isCount(sessions.revoked) ||
    !isCount(sessions.expired) ||
    !isCount(devices.total) ||
    !isCount(devices.active) ||
    !isCount(devices.revoked)
  ) {
    return null;
  }

  return {
    ...user,
    hasCredential: value.hasCredential,
    sessions: {
      total: sessions.total,
      active: sessions.active,
      revoked: sessions.revoked,
      expired: sessions.expired,
    },
    devices: {
      total: devices.total,
      active: devices.active,
      revoked: devices.revoked,
    },
  };
}

export function parseAdminUserQuery(
  params: Record<string, string | string[] | undefined>,
): AdminUserQuery {
  const search = typeof params.search === 'string' ? params.search.trim().normalize('NFC') : '';

  const searchLength = Array.from(search).length;

  const validSearch =
    searchLength >= 2 &&
    searchLength <= 100 &&
    !/[\u0000-\u001F\u007F-\u009F\uD800-\uDFFF]/u.test(search);

  const offset =
    typeof params.offset === 'string' && /^(0|[1-9]\d{0,4})$/.test(params.offset)
      ? Number(params.offset)
      : 0;

  return {
    search: validSearch ? search : undefined,
    status: isUserStatus(params.status) ? params.status : undefined,
    role: isUserRole(params.role) ? params.role : undefined,
    limit: 20,
    offset: offset <= 10000 ? offset : 0,
  };
}

export function buildAdminUserQuery(query: AdminUserQuery): string {
  const params = new URLSearchParams({
    limit: String(query.limit),
    offset: String(query.offset),
  });

  if (query.search) params.set('search', query.search);
  if (query.status) params.set('status', query.status);
  if (query.role) params.set('role', query.role);

  return params.toString();
}
