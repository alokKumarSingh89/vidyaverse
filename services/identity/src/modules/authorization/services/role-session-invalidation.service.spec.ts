import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Prisma } from '../../../generated/prisma/client.js';

import { SessionRevocationReason } from '../../../generated/prisma/enums.js';

import { RoleSessionInvalidationService } from './role-session-invalidation.service.js';

describe('RoleSessionInvalidationService', () => {
  const executeRaw = vi.fn();

  const transaction = {
    $executeRaw: executeRaw,
  } as unknown as Prisma.TransactionClient;

  const userId = '11111111-1111-4111-8111-111111111111';

  let service: RoleSessionInvalidationService;

  beforeEach(() => {
    executeRaw.mockReset();

    executeRaw.mockResolvedValue(2);

    service = new RoleSessionInvalidationService();
  });

  it('returns the number of revoked sessions', async () => {
    await expect(service.invalidate(transaction, userId)).resolves.toBe(2);
  });

  it('uses the security policy revocation reason', async () => {
    await service.invalidate(transaction, userId);

    const [, reason, identifier] = executeRaw.mock.calls[0];

    expect(reason).toBe(SessionRevocationReason.SECURITY_POLICY);

    expect(identifier).toBe(userId);
  });

  it('revokes only active sessions belonging to the target', async () => {
    await service.invalidate(transaction, userId);

    const sql = executeRaw.mock.calls[0][0].join('?');

    expect(sql).toContain('UPDATE sessions');

    expect(sql).toContain("status = 'REVOKED'");

    expect(sql).toContain('WHERE user_id = ?::uuid');

    expect(sql).toContain("AND status = 'ACTIVE'");

    expect(sql).toContain('AND revoked_at IS NULL');
  });

  it('uses database timestamps', async () => {
    await service.invalidate(transaction, userId);

    const sql = executeRaw.mock.calls[0][0].join('?');

    expect(sql).toContain('revoked_at = clock_timestamp()');

    expect(sql).toContain('updated_at = clock_timestamp()');
  });

  it('returns zero when no active sessions exist', async () => {
    executeRaw.mockResolvedValue(0);

    await expect(service.invalidate(transaction, userId)).resolves.toBe(0);
  });

  it('propagates persistence failures', async () => {
    const error = new Error('Session invalidation failed');

    executeRaw.mockRejectedValue(error);

    await expect(service.invalidate(transaction, userId)).rejects.toBe(error);
  });
});
