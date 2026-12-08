import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ServiceUnavailableException } from '@nestjs/common';

import type { ConfigService } from '@nestjs/config';

import type { PrismaService } from '../../database/prisma.service.js';

import { UserAdministrationActivationService } from './user-administration-activation.service.js';

describe('UserAdministrationActivationService', () => {
  const databaseUrl =
    'postgresql://identity:password@localhost:5434/identity_db';

  const mappings = new Set<string>();

  function mappingKey(mapping: {
    roleId: string;
    permissionId: string;
  }): string {
    return `${mapping.roleId}:${mapping.permissionId}`;
  }

  const transaction = {
    $executeRaw: vi.fn(),

    role: {
      findUniqueOrThrow: vi.fn(),
    },

    permission: {
      findUniqueOrThrow: vi.fn(),
    },

    rolePermission: {
      createMany: vi.fn(),
      deleteMany: vi.fn(),
      findFirst: vi.fn(),
    },
  };

  const prisma = {
    $transaction: vi.fn(),
  };

  const config = {
    get: vi.fn(),
  };

  const service = new UserAdministrationActivationService(
    prisma as unknown as PrismaService,
    config as unknown as ConfigService,
  );

  beforeEach(() => {
    vi.resetAllMocks();

    mappings.clear();

    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('DATABASE_URL', databaseUrl);

    config.get.mockImplementation((key: string) => process.env[key]);

    prisma.$transaction.mockImplementation(async (callback) =>
      callback(transaction),
    );

    transaction.$executeRaw.mockResolvedValue(0);

    transaction.role.findUniqueOrThrow.mockImplementation(
      async ({ where }) => ({
        id: where.code,
      }),
    );

    transaction.permission.findUniqueOrThrow.mockImplementation(
      async ({ where }) => ({
        id: where.code,
      }),
    );

    transaction.rolePermission.createMany.mockImplementation(
      async ({ data }) => {
        const key = mappingKey(data[0]);

        if (mappings.has(key)) {
          return { count: 0 };
        }

        mappings.add(key);

        return { count: 1 };
      },
    );

    transaction.rolePermission.deleteMany.mockImplementation(
      async ({ where }) => ({
        count: mappings.delete(mappingKey(where)) ? 1 : 0,
      }),
    );

    transaction.rolePermission.findFirst.mockImplementation(
      async ({ where }) =>
        mappings.has(mappingKey(where)) ? { roleId: where.roleId } : null,
    );
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('reports twelve permission mappings', async () => {
    const result = await service.execute('status');

    expect(result.permissions).toHaveLength(12);
    expect(result.changed).toBe(0);
  });

  it('does not mutate permissions for status', async () => {
    await service.execute('status');

    expect(transaction.rolePermission.createMany).not.toHaveBeenCalled();

    expect(transaction.rolePermission.deleteMany).not.toHaveBeenCalled();
  });

  it('enables twelve mappings', async () => {
    const result = await service.execute('enable');

    expect(result.changed).toBe(12);

    expect(result.permissions.every((item) => item.enabled)).toBe(true);
  });

  it('makes repeated activation idempotent', async () => {
    await service.execute('enable');

    const result = await service.execute('enable');

    expect(result.changed).toBe(0);
  });

  it('disables the configured mappings', async () => {
    await service.execute('enable');

    const result = await service.execute('disable');

    expect(result.changed).toBe(12);

    expect(result.permissions.every((item) => !item.enabled)).toBe(true);
  });

  it('makes repeated deactivation idempotent', async () => {
    await service.execute('enable');
    await service.execute('disable');

    const result = await service.execute('disable');

    expect(result.changed).toBe(0);
  });

  it('preserves unrelated role permissions', async () => {
    mappings.add('ADMIN:identity.role.read');

    await service.execute('enable');
    await service.execute('disable');

    expect(mappings.has('ADMIN:identity.role.read')).toBe(true);
  });

  it('does not grant audit permissions', async () => {
    const result = await service.execute('enable');

    expect(result.permissions.map((item) => item.permissionCode)).not.toContain(
      'identity.audit.read',
    );
  });

  it('acquires the authorization lock first', async () => {
    await service.execute('enable');

    expect(transaction.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
      transaction.role.findUniqueOrThrow.mock.invocationCallOrder[0],
    );
  });

  it('rejects production execution', async () => {
    vi.stubEnv('NODE_ENV', 'production');

    await expect(service.execute('enable')).rejects.toThrow();

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects mismatched database configuration', async () => {
    config.get.mockImplementation((key: string) =>
      key === 'DATABASE_URL'
        ? 'postgresql://localhost:5434/identity_db'
        : process.env[key],
    );

    await expect(service.execute('enable')).rejects.toThrow();

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('sanitizes database failures', async () => {
    transaction.permission.findUniqueOrThrow.mockRejectedValue(
      new Error('Sensitive database information'),
    );

    await expect(service.execute('enable')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
