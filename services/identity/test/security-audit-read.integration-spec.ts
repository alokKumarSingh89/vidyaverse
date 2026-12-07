import { randomUUID } from 'node:crypto';

import { ConfigModule } from '@nestjs/config';

import { Test, type TestingModule } from '@nestjs/testing';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  RoleCode,
  SecurityAuditAction,
  SecurityAuditActorType,
  SecurityAuditOutcome,
} from '../src/generated/prisma/enums.js';

import { DatabaseModule } from '../src/modules/database/database.module.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { SecurityAuditModule } from '../src/modules/security-audit/security-audit.module.js';

import { SecurityAuditReadService } from '../src/modules/security-audit/services/security-audit-read.service.js';

describe('Security audit PostgreSQL integration', () => {
  let module: TestingModule;

  let prisma: PrismaService;

  let service: SecurityAuditReadService;

  const actorUserId = randomUUID();

  const actorSessionId = randomUUID();

  const targetUserId = randomUUID();

  const otherTargetUserId = randomUUID();

  const eventIds: string[] = [];

  const firstTimestamp = new Date('2026-12-01T10:00:00.000Z');

  const secondTimestamp = new Date('2026-12-02T10:00:00.000Z');

  beforeAll(async () => {
    if (process.env.NODE_ENV !== 'test' || !process.env.DATABASE_URL) {
      throw new Error('Test database configuration required');
    }

    const url = new URL(process.env.DATABASE_URL);

    if (
      !['postgres:', 'postgresql:'].includes(url.protocol) ||
      !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
      url.pathname !== '/identity_test_db'
    ) {
      throw new Error('Unsafe database configuration');
    }

    module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,

          ignoreEnvFile: true,
        }),

        DatabaseModule,

        SecurityAuditModule,
      ],
    }).compile();

    await module.init();

    prisma = module.get(PrismaService);

    service = module.get(SecurityAuditReadService);

    for (let index = 0; index < 12; index++) {
      const id = randomUUID();

      eventIds.push(id);

      await prisma.securityAuditEvent.create({
        data: {
          id,

          action:
            index % 2 === 0
              ? SecurityAuditAction.ROLE_ASSIGNED
              : SecurityAuditAction.ROLE_REVOKED,

          outcome:
            index < 10
              ? SecurityAuditOutcome.SUCCESS
              : SecurityAuditOutcome.NO_CHANGE,

          actorType: SecurityAuditActorType.USER,

          actorUserId,

          actorSessionId,

          targetUserId,

          roleCode: RoleCode.CONTENT_MANAGER,

          createdAt: index < 6 ? firstTimestamp : secondTimestamp,
        },
      });
    }

    const otherEventId = randomUUID();

    eventIds.push(otherEventId);

    await prisma.securityAuditEvent.create({
      data: {
        id: otherEventId,

        action: SecurityAuditAction.ROLE_ASSIGNED,

        outcome: SecurityAuditOutcome.SUCCESS,

        actorType: SecurityAuditActorType.USER,

        actorUserId,

        actorSessionId,

        targetUserId: otherTargetUserId,

        roleCode: RoleCode.STUDENT,

        createdAt: secondTimestamp,
      },
    });
  });

  afterAll(async () => {
    try {
      if (prisma && eventIds.length > 0) {
        await prisma.securityAuditEvent.deleteMany({
          where: {
            id: {
              in: eventIds,
            },
          },
        });
      }
    } finally {
      await module?.close();
    }
  });

  it('returns audit events for a target user', async () => {
    const result = await service.list({
      limit: 20,

      targetUserId,
    });

    expect(result.items).toHaveLength(12);
  });

  it('isolates different target users', async () => {
    const result = await service.list({
      limit: 20,

      targetUserId: otherTargetUserId,
    });

    expect(result.items).toHaveLength(1);

    expect(result.items[0]?.roleCode).toBe(RoleCode.STUDENT);
  });

  it('filters by actor', async () => {
    const result = await service.list({
      limit: 20,

      actorUserId,
    });

    expect(result.items).toHaveLength(13);
  });

  it('filters by action', async () => {
    const result = await service.list({
      limit: 20,

      targetUserId,

      action: SecurityAuditAction.ROLE_ASSIGNED,
    });

    expect(result.items).toHaveLength(6);
  });

  it('filters by outcome', async () => {
    const result = await service.list({
      limit: 20,

      targetUserId,

      outcome: SecurityAuditOutcome.NO_CHANGE,
    });

    expect(result.items).toHaveLength(2);
  });

  it('filters by role', async () => {
    const result = await service.list({
      limit: 20,

      actorUserId,

      roleCode: RoleCode.CONTENT_MANAGER,
    });

    expect(result.items).toHaveLength(12);
  });

  it('filters by actor type', async () => {
    const result = await service.list({
      limit: 20,

      actorUserId,

      actorType: SecurityAuditActorType.SYSTEM,
    });

    expect(result.items).toHaveLength(0);
  });

  it('uses inclusive start and exclusive end dates', async () => {
    const result = await service.list({
      limit: 20,

      targetUserId,

      from: firstTimestamp.toISOString(),

      to: secondTimestamp.toISOString(),
    });

    expect(result.items).toHaveLength(6);
  });

  it('returns all records without pagination duplicates', async () => {
    const ids: string[] = [];

    let cursor: string | undefined;

    for (let pageNumber = 0; pageNumber < 10; pageNumber++) {
      const page = await service.list({
        limit: 3,

        targetUserId,

        cursor,
      });

      ids.push(...page.items.map((item) => item.id));

      if (!page.pagination.hasMore) {
        break;
      }

      cursor = page.pagination.nextCursor ?? undefined;

      expect(cursor).toBeDefined();
    }

    expect(ids).toHaveLength(12);

    expect(new Set(ids).size).toBe(12);

    expect([...ids].sort()).toEqual(eventIds.slice(0, 12).sort());
  });

  it('uses deterministic ordering for identical timestamps', async () => {
    const result = await service.list({
      limit: 20,

      targetUserId,
    });

    const expected = [...result.items].sort(
      (left, right) =>
        right.createdAt.getTime() - left.createdAt.getTime() ||
        (right.id > left.id ? 1 : right.id < left.id ? -1 : 0),
    );

    expect(result.items).toEqual(expected);
  });

  it('combines multiple filters', async () => {
    const result = await service.list({
      limit: 20,

      actorUserId,

      targetUserId,

      action: SecurityAuditAction.ROLE_REVOKED,

      outcome: SecurityAuditOutcome.SUCCESS,

      roleCode: RoleCode.CONTENT_MANAGER,
    });

    expect(result.items).toHaveLength(5);
  });
});
