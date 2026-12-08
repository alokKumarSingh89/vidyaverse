import {
  USER_ROLES,
  USER_STATUSES,
  type AdminUserQuery,
  type UserRoleCode,
  type UserStatus,
} from './admin-user.types';

export type UserSearchParameters = Record<string, string | string[] | undefined>;

export const USER_PAGE_SIZE = 20;
export const USER_MAX_OFFSET = 10000;

export function isUserRole(value: unknown): value is UserRoleCode {
  return typeof value === 'string' && (USER_ROLES as readonly string[]).includes(value);
}

export function isUserStatus(value: unknown): value is UserStatus {
  return typeof value === 'string' && (USER_STATUSES as readonly string[]).includes(value);
}

export function isUserId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}

export function parseUserQuery(params: UserSearchParameters): AdminUserQuery {
  const search = typeof params.search === 'string' ? params.search.trim().normalize('NFC') : '';

  const length = Array.from(search).length;

  const validSearch =
    length >= 2 &&
    length <= 100 &&
    !/[\u0000-\u001F\u007F-\u009F]/u.test(search) &&
    !/[\uD800-\uDFFF]/u.test(search);

  const requestedOffset =
    typeof params.offset === 'string' && /^(0|[1-9]\d*)$/.test(params.offset)
      ? Number(params.offset)
      : 0;

  const offset =
    Number.isSafeInteger(requestedOffset) &&
    requestedOffset >= 0 &&
    requestedOffset <= USER_MAX_OFFSET
      ? requestedOffset
      : 0;

  return {
    ...(validSearch ? { search } : {}),
    ...(isUserStatus(params.status) ? { status: params.status } : {}),
    ...(isUserRole(params.role) ? { role: params.role } : {}),
    limit: USER_PAGE_SIZE,
    offset,
  };
}

export function userQueryString(query: AdminUserQuery): string {
  const params = new URLSearchParams({
    limit: String(query.limit),
    offset: String(query.offset),
  });

  if (query.search) params.set('search', query.search);
  if (query.status) params.set('status', query.status);
  if (query.role) params.set('role', query.role);

  return params.toString();
}

export function userPageHref(query: AdminUserQuery, offset: number): string {
  return `/users?${userQueryString({
    ...query,
    offset,
  })}`;
}
