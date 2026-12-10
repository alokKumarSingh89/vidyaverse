import {
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  RoleCode,
  SecurityAuditAction,
  SecurityAuditActorType,
  SecurityAuditOutcome,
} from '../../../generated/prisma/enums.js';

import type { PrismaService } from '../../database/prisma.service.js';

import { SecurityAuditReadService } from './security-audit-read.service.js';

import {
  decodeSecurityAuditCursor,
  encodeSecurityAuditCursor,
} from '../utils/security-audit-cursor.util.js';

describe('SecurityAuditReadService', () => {
  const actorUserId = '11111111-1111-4111-8111-111111111111';

  const targetUserId = '22222222-2222-4222-8222-222222222222';

  const event = {
    id: '33333333-3333-4333-8333-333333333333',

    action: SecurityAuditAction.ROLE_ASSIGNED,

    outcome: SecurityAuditOutcome.SUCCESS,

    actorType: SecurityAuditActorType.USER,

    actorUserId,

    actorSessionId: '44444444-4444-4444-8444-444444444444',

    targetUserId,

    roleCode: RoleCode.CONTENT_MANAGER,

    createdAt: new Date('2026-12-07T10:00:00.000Z'),
  };

  const prisma = {
    childProfile: {
      findMany: vi.fn(),
    },
    securityAuditEvent: {
      findMany: vi.fn(),
    },
  };

  let service: SecurityAuditReadService;

  beforeEach(() => {
    vi.resetAllMocks();

    prisma.childProfile.findMany.mockResolvedValue([]);

    prisma.securityAuditEvent.findMany.mockResolvedValue([]);

    service = new SecurityAuditReadService(prisma as unknown as PrismaService);
  });

  it('returns an empty page', async () => {
    await expect(service.list({ limit: 20 })).resolves.toEqual({
      items: [],

      pagination: {
        limit: 20,
        hasMore: false,
        nextCursor: null,
      },
    });
  });

  it('fetches one additional record', async () => {
    await service.list({ limit: 10 });

    expect(prisma.securityAuditEvent.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 11,
      }),
    );
  });

  it('loads only protected child identifiers', async () => {
    await service.list({ limit: 20 });

    expect(prisma.childProfile.findMany).toHaveBeenCalledWith({
      select: {
        userId: true,
      },
    });
  });

  it('combines explicit target filters with mandatory child exclusions', async () => {
    const childUserId = '66666666-6666-4666-8666-666666666666';

    prisma.childProfile.findMany.mockResolvedValue([{ userId: childUserId }]);

    await service.list({
      limit: 20,
      targetUserId: childUserId,
    });

    expect(prisma.securityAuditEvent.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          AND: [
            {
              targetUserId: childUserId,
            },
            {
              AND: [
                {
                  OR: [
                    {
                      actorUserId: null,
                    },
                    {
                      actorUserId: {
                        notIn: [childUserId],
                      },
                    },
                  ],
                },
                {
                  targetUserId: {
                    notIn: [childUserId],
                  },
                },
              ],
            },
          ],
        },
        take: 21,
      }),
    );
  });

  it('fails closed when protected child lookup fails', async () => {
    prisma.childProfile.findMany.mockRejectedValue(
      new Error('Protected child lookup unavailable'),
    );

    await expect(service.list({ limit: 20 })).rejects.toMatchObject({
      status: 503,
    });

    expect(prisma.securityAuditEvent.findMany).not.toHaveBeenCalled();
  });

  it('uses deterministic ordering', async () => {
    await service.list({ limit: 20 });

    expect(prisma.securityAuditEvent.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
    );
  });

  it('returns a continuation cursor', async () => {
    prisma.securityAuditEvent.findMany.mockResolvedValue([
      event,
      {
        ...event,

        id: '55555555-5555-4555-8555-555555555555',
      },
    ]);

    const result = await service.list({ limit: 1 });

    expect(result.items).toHaveLength(1);

    expect(result.pagination.hasMore).toBe(true);

    expect(decodeSecurityAuditCursor(result.pagination.nextCursor!)).toEqual({
      id: event.id,

      createdAt: event.createdAt,
    });
  });

  it('does not return a cursor on the last page', async () => {
    prisma.securityAuditEvent.findMany.mockResolvedValue([event]);

    const result = await service.list({ limit: 20 });

    expect(result.pagination).toEqual({
      limit: 20,
      hasMore: false,
      nextCursor: null,
    });
  });

  it('applies keyset pagination', async () => {
    await service.list({
      limit: 20,

      cursor: encodeSecurityAuditCursor(event),
    });

    expect(prisma.securityAuditEvent.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          AND: [
            {
              OR: [
                {
                  createdAt: {
                    lt: event.createdAt,
                  },
                },
                {
                  createdAt: event.createdAt,

                  id: {
                    lt: event.id,
                  },
                },
              ],
            },
          ],
        },
      }),
    );
  });

  it('combines all supported filters', async () => {
    await service.list({
      limit: 20,

      action: event.action,

      outcome: event.outcome,

      actorType: event.actorType,

      actorUserId,

      targetUserId,

      roleCode: event.roleCode,

      from: '2026-12-01T00:00:00.000Z',

      to: '2026-12-08T00:00:00.000Z',
    });

    expect(prisma.securityAuditEvent.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          AND: [
            { action: event.action },

            { outcome: event.outcome },

            { actorType: event.actorType },

            { actorUserId },

            { targetUserId },

            { roleCode: event.roleCode },

            {
              createdAt: {
                gte: new Date('2026-12-01T00:00:00.000Z'),
              },
            },

            {
              createdAt: {
                lt: new Date('2026-12-08T00:00:00.000Z'),
              },
            },
          ],
        },
      }),
    );
  });

  it.each([0, -1, 101, 1.5, NaN, Infinity])(
    'rejects invalid page size %s',
    async (limit) => {
      await expect(service.list({ limit })).rejects.toBeInstanceOf(
        BadRequestException,
      );

      expect(prisma.securityAuditEvent.findMany).not.toHaveBeenCalled();
    },
  );

  it('rejects reversed date ranges', async () => {
    await expect(
      service.list({
        limit: 20,

        from: '2026-12-08T00:00:00Z',

        to: '2026-12-01T00:00:00Z',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects dates without timezone', async () => {
    await expect(
      service.list({
        limit: 20,

        from: '2026-12-07T10:00:00',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects invalid cursors before querying', async () => {
    await expect(
      service.list({
        limit: 20,

        cursor: 'invalid',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.securityAuditEvent.findMany).not.toHaveBeenCalled();
  });

  it('sanitizes database failures', async () => {
    prisma.securityAuditEvent.findMany.mockRejectedValue(
      new Error('Sensitive database error'),
    );

    await expect(service.list({ limit: 20 })).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('uses an explicit field allowlist', async () => {
    await service.list({ limit: 20 });

    expect(prisma.securityAuditEvent.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        select: {
          id: true,
          action: true,
          outcome: true,
          actorType: true,
          actorUserId: true,
          actorSessionId: true,
          targetUserId: true,
          roleCode: true,
          createdAt: true,
        },
      }),
    );
  });
});
