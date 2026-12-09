import { BadRequestException } from '@nestjs/common';

import { describe, expect, it, vi } from 'vitest';

import type { Prisma } from '../../../generated/prisma/client.js';

import { IDENTITY_PERMISSION } from '../constants/permission.constants.js';

import { RolePermissionRepository } from '../repositories/role-permission.repository.js';

import { assertRegisteredPermissionCodes } from './role-permission-policy.util.js';

describe('Registered permission policy', () => {
  it('accepts registered identity permissions', () => {
    expect(() =>
      assertRegisteredPermissionCodes([
        IDENTITY_PERMISSION.USER_READ,
        IDENTITY_PERMISSION.USER_LIST,
      ]),
    ).not.toThrow();
  });

  it('accepts registered curriculum permissions', () => {
    expect(() =>
      assertRegisteredPermissionCodes([
        IDENTITY_PERMISSION.CURRICULUM_READ,
        IDENTITY_PERMISSION.CURRICULUM_PUBLISH,
      ]),
    ).not.toThrow();
  });

  it('accepts the complete application permission catalog', () => {
    expect(() =>
      assertRegisteredPermissionCodes(Object.values(IDENTITY_PERMISSION)),
    ).not.toThrow();
  });

  it('accepts an empty permission collection', () => {
    expect(() => assertRegisteredPermissionCodes([])).not.toThrow();
  });

  it('rejects unknown permission codes', () => {
    expect(() =>
      assertRegisteredPermissionCodes(['identity.unknown.permission']),
    ).toThrow(BadRequestException);
  });

  it('rejects mixed registered and unregistered permissions', () => {
    expect(() =>
      assertRegisteredPermissionCodes([
        IDENTITY_PERMISSION.USER_READ,
        'identity.unknown.permission',
      ]),
    ).toThrow(BadRequestException);
  });

  it('rejects wildcard permissions', () => {
    expect(() => assertRegisteredPermissionCodes(['identity.user.*'])).toThrow(
      BadRequestException,
    );
  });

  it('rejects duplicate registered permissions', () => {
    expect(() =>
      assertRegisteredPermissionCodes([
        IDENTITY_PERMISSION.USER_READ,
        IDENTITY_PERMISSION.USER_READ,
      ]),
    ).toThrow(BadRequestException);
  });

  it('rejects invalid permission syntax', () => {
    expect(() =>
      assertRegisteredPermissionCodes(['IDENTITY.USER.READ']),
    ).toThrow(BadRequestException);
  });
});

describe('Role permission repository catalog enforcement', () => {
  const repository = new RolePermissionRepository();

  it('rejects unknown permissions even if they exist in PostgreSQL', async () => {
    const findMany = vi.fn().mockResolvedValue([
      {
        id: 'unknown-permission-id',
        code: 'identity.unknown.permission',
      },
    ]);

    const transaction = {
      permission: { findMany },
    } as unknown as Prisma.TransactionClient;

    await expect(
      repository.resolvePermissions(transaction, [
        'identity.unknown.permission',
      ]),
    ).rejects.toThrow(BadRequestException);

    expect(findMany).not.toHaveBeenCalled();
  });

  it('rejects registered permissions missing from PostgreSQL', async () => {
    const findMany = vi.fn().mockResolvedValue([]);

    const transaction = {
      permission: { findMany },
    } as unknown as Prisma.TransactionClient;

    await expect(
      repository.resolvePermissions(transaction, [
        IDENTITY_PERMISSION.USER_READ,
      ]),
    ).rejects.toThrow(BadRequestException);

    expect(findMany).toHaveBeenCalledOnce();
  });

  it('resolves permissions registered in both code and PostgreSQL', async () => {
    const permission = {
      id: 'registered-permission-id',
      code: IDENTITY_PERMISSION.USER_READ,
    };

    const findMany = vi.fn().mockResolvedValue([permission]);

    const transaction = {
      permission: { findMany },
    } as unknown as Prisma.TransactionClient;

    await expect(
      repository.resolvePermissions(transaction, [
        IDENTITY_PERMISSION.USER_READ,
      ]),
    ).resolves.toEqual([permission]);

    expect(findMany).toHaveBeenCalledWith({
      where: {
        code: {
          in: [IDENTITY_PERMISSION.USER_READ],
        },
      },
      select: {
        id: true,
        code: true,
      },
    });
  });
});
