import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Prisma } from '../../../generated/prisma/client.js';

import { AUTHORIZATION_TRANSACTION_LOCK } from '../constants/authorization-lock.constants.js';

import { acquireRoleManagementLock } from './authorization-lock.util.js';

describe('Authorization transaction lock', () => {
  const executeRaw = vi.fn();

  const transaction = {
    $executeRaw: executeRaw,
  } as unknown as Prisma.TransactionClient;

  beforeEach(() => {
    executeRaw.mockReset();

    executeRaw.mockResolvedValue(0);
  });

  it('acquires a transaction-scoped advisory lock', async () => {
    await acquireRoleManagementLock(transaction);

    expect(executeRaw).toHaveBeenCalledTimes(1);

    const [strings, namespace, lockId] = executeRaw.mock.calls[0];

    const sql = strings.join('?');

    expect(sql).toContain('pg_advisory_xact_lock');

    expect(namespace).toBe(AUTHORIZATION_TRANSACTION_LOCK.namespace);

    expect(lockId).toBe(AUTHORIZATION_TRANSACTION_LOCK.roleManagement);
  });

  it('propagates lock acquisition failures', async () => {
    const error = new Error('Unable to acquire authorization lock');

    executeRaw.mockRejectedValueOnce(error);

    await expect(acquireRoleManagementLock(transaction)).rejects.toBe(error);
  });
});
