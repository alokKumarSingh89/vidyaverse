import type { AdminUser, AdminUserDetails, AdminUserPage, AdminUserRole } from './admin-user.types';

import { isUserId, isUserRole, isUserStatus } from './admin-user-query';

import { isRecord } from './validation';

function invalidResponse(): never {
  throw new Error('Invalid user administration response');
}

function isDate(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value));
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function parseRole(value: unknown): AdminUserRole {
  if (!isRecord(value) || !isUserRole(value.code) || typeof value.name !== 'string') {
    return invalidResponse();
  }

  return {
    code: value.code,
    name: value.name,
  };
}

export function parseAdminUser(value: unknown): AdminUser {
  if (
    !isRecord(value) ||
    !isUserId(value.id) ||
    !(value.email === null || typeof value.email === 'string') ||
    typeof value.displayName !== 'string' ||
    !isUserStatus(value.status) ||
    !(value.emailVerifiedAt === null || isDate(value.emailVerifiedAt)) ||
    !isDate(value.createdAt) ||
    !isDate(value.updatedAt) ||
    !Array.isArray(value.roles) ||
    value.roles.length > 100
  ) {
    return invalidResponse();
  }

  return {
    id: value.id,
    email: value.email,
    displayName: value.displayName,
    status: value.status,
    emailVerifiedAt: value.emailVerifiedAt,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
    roles: value.roles.map(parseRole),
  };
}

export function parseAdminUserPage(value: unknown): AdminUserPage {
  if (!isRecord(value) || !Array.isArray(value.items) || !isRecord(value.pagination)) {
    return invalidResponse();
  }

  const pagination = value.pagination;

  if (
    !isCount(pagination.limit) ||
    pagination.limit < 1 ||
    pagination.limit > 100 ||
    !isCount(pagination.offset) ||
    pagination.offset > 10000 ||
    !isCount(pagination.total) ||
    typeof pagination.hasMore !== 'boolean' ||
    value.items.length > pagination.limit
  ) {
    return invalidResponse();
  }

  return {
    items: value.items.map(parseAdminUser),
    pagination: {
      limit: pagination.limit,
      offset: pagination.offset,
      total: pagination.total,
      hasMore: pagination.hasMore,
    },
  };
}

export function parseAdminUserDetails(value: unknown): AdminUserDetails {
  const user = parseAdminUser(value);

  if (
    !isRecord(value) ||
    typeof value.hasCredential !== 'boolean' ||
    !isRecord(value.sessions) ||
    !isRecord(value.devices)
  ) {
    return invalidResponse();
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
    return invalidResponse();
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
