import {
  BadRequestException,
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';

import type { ConfigService } from '@nestjs/config';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '../../database/prisma.service.js';

import type { AdminPermissionOperation } from '../types/admin-permission-activation.types.js';

import { AdminPermissionActivationService } from './admin-permission-activation.service.js';

describe('AdminPermissionActivationService', () => {
  const localDatabaseUrl = 'postgresql://test:test@localhost:5434/identity_db';

  const tx = {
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

      findUnique: vi.fn(),
    },
  };

  const prisma = {
    $transaction: vi.fn(),
  };

  const config = {
    get: vi.fn(),
  };

  let service: AdminPermissionActivationService;

  beforeEach(() => {
    vi.resetAllMocks();

    vi.stubEnv('NODE_ENV', 'development');

    config.get.mockImplementation((key: string) => {
      if (key === 'NODE_ENV') {
        return 'development';
      }

      if (key === 'DATABASE_URL') {
        return localDatabaseUrl;
      }

      return undefined;
    });

    prisma.$transaction.mockImplementation(async (callback) => callback(tx));

    tx.$executeRaw.mockResolvedValue(0);

    tx.role.findUniqueOrThrow.mockResolvedValue({
      id: 'role-id',
    });

    tx.permission.findUniqueOrThrow.mockResolvedValue({
      id: 'permission-id',
    });

    tx.rolePermission.createMany.mockResolvedValue({
      count: 1,
    });

    tx.rolePermission.deleteMany.mockResolvedValue({
      count: 1,
    });

    tx.rolePermission.findUnique.mockResolvedValue({
      roleId: 'role-id',
    });

    service = new AdminPermissionActivationService(
      prisma as unknown as PrismaService,

      config as unknown as ConfigService,
    );
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('enables all five administrative grants', async () => {
    const result = await service.execute('enable');

    expect(result).toMatchObject({
      success: true,

      operation: 'enable',

      changed: 5,
    });

    expect(result.permissions).toHaveLength(5);

    expect(tx.rolePermission.createMany).toHaveBeenCalledTimes(5);

    expect(tx.rolePermission.deleteMany).not.toHaveBeenCalled();
  });

  it('supports idempotent activation', async () => {
    tx.rolePermission.createMany.mockResolvedValue({
      count: 0,
    });

    const result = await service.execute('enable');

    expect(result.changed).toBe(0);
  });

  it('disables administrative grants', async () => {
    tx.rolePermission.findUnique.mockResolvedValue(null);

    const result = await service.execute('disable');

    expect(result.changed).toBe(5);

    expect(result.permissions.every((permission) => !permission.enabled)).toBe(
      true,
    );

    expect(tx.rolePermission.deleteMany).toHaveBeenCalledTimes(5);
  });

  it('supports idempotent deactivation', async () => {
    tx.rolePermission.deleteMany.mockResolvedValue({
      count: 0,
    });

    const result = await service.execute('disable');

    expect(result.changed).toBe(0);
  });

  it('returns status without modifying grants', async () => {
    const result = await service.execute('status');

    expect(result.changed).toBe(0);

    expect(result.permissions).toHaveLength(5);

    expect(tx.rolePermission.createMany).not.toHaveBeenCalled();

    expect(tx.rolePermission.deleteMany).not.toHaveBeenCalled();
  });

  it('does not modify ordinary learner permissions', async () => {
    const result = await service.execute('enable');

    expect(
      new Set(result.permissions.map((permission) => permission.roleCode)),
    ).toEqual(new Set(['ADMIN', 'SUPER_ADMIN']));
  });

  it('acquires the shared authorization transaction lock', async () => {
    await service.execute('enable');

    expect(tx.$executeRaw).toHaveBeenCalledTimes(1);

    expect(tx.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
      tx.rolePermission.createMany.mock.invocationCallOrder[0],
    );
  });

  it.each(['production', 'test', 'staging', ''])(
    'rejects environment %s',
    async (environment) => {
      vi.stubEnv('NODE_ENV', environment);

      await expect(service.execute('enable')).rejects.toBeInstanceOf(
        ForbiddenException,
      );

      expect(prisma.$transaction).not.toHaveBeenCalled();
    },
  );

  it.each([
    'postgresql://test:test@remote.example/identity_db',
    'postgresql://test:test@localhost/identity_test_db',
    'postgresql://test:test@localhost/production',
    'https://localhost/identity_db',
    'invalid-url',
  ])('rejects unsafe database URL %s', async (databaseUrl) => {
    config.get.mockImplementation((key: string) =>
      key === 'NODE_ENV' ? 'development' : databaseUrl,
    );

    await expect(service.execute('enable')).rejects.toBeInstanceOf(
      ForbiddenException,
    );

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects configuration environment mismatch', async () => {
    config.get.mockImplementation((key: string) =>
      key === 'NODE_ENV' ? 'production' : localDatabaseUrl,
    );

    await expect(service.execute('enable')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('rejects unsupported operations', async () => {
    await expect(
      service.execute('unknown' as AdminPermissionOperation),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('sanitizes database failures', async () => {
    prisma.$transaction.mockRejectedValue(
      new Error('Sensitive database information'),
    );

    await expect(service.execute('enable')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('fails when a permission is missing', async () => {
    tx.permission.findUniqueOrThrow.mockRejectedValue(
      new Error('Permission missing'),
    );

    await expect(service.execute('enable')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
