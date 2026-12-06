import { randomUUID } from 'node:crypto';

import type { INestApplicationContext } from '@nestjs/common';

import { NestFactory } from '@nestjs/core';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import {
  ClientType,
  SessionStatus,
  UserStatus,
} from '../src/generated/prisma/enums.js';

import { MaintenanceModule } from '../src/modules/maintenance/maintenance.module.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { SessionService } from '../src/modules/session/services/session.service.js';

import { SessionMaintenanceService } from '../src/modules/session/services/session-maintenance.service.js';

import { OutboxWorkerService } from '../src/modules/outbox/services/outbox-worker.service.js';

function assertTestEnvironment(): void {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error('Test database URL is missing');
  }

  const url = new URL(databaseUrl);

  if (
    process.env.NODE_ENV !== 'test' ||
    !['localhost', '127.0.0.1'].includes(url.hostname) ||
    url.pathname !== '/identity_test_db' ||
    process.env.OUTBOX_WORKER_ENABLED !== 'false'
  ) {
    throw new Error('Unsafe maintenance test environment');
  }
}

describe('Standalone session maintenance', () => {
  let app: INestApplicationContext;

  let prisma: PrismaService;

  let sessions: SessionService;

  let maintenance: SessionMaintenanceService;

  const createdUserIds: string[] = [];

  beforeAll(async () => {
    assertTestEnvironment();

    app = await NestFactory.createApplicationContext(MaintenanceModule, {
      abortOnError: false,

      logger: false,
    });

    prisma = app.get(PrismaService);

    sessions = app.get(SessionService);

    maintenance = app.get(SessionMaintenanceService);

    if ((await prisma.session.count()) !== 0) {
      throw new Error('Maintenance tests require an empty session table');
    }
  });

  afterEach(async () => {
    if (prisma && createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: {
          id: {
            in: createdUserIds,
          },
        },
      });

      createdUserIds.length = 0;
    }
  });

  afterAll(async () => {
    await app?.close();
  });

  async function createSession(expired: boolean) {
    const user = await prisma.user.create({
      data: {
        email: `maintenance-${randomUUID()}@example.test`,

        displayName: 'Maintenance test learner',

        status: UserStatus.ACTIVE,

        emailVerifiedAt: new Date(),
      },
    });

    createdUserIds.push(user.id);

    const { session } = await sessions.createSession({
      userId: user.id,

      clientId: randomUUID(),

      clientType: ClientType.WEB,
    });

    if (expired) {
      await prisma.$executeRaw`
        UPDATE sessions
        SET
          authenticated_at =
            statement_timestamp()
              - interval '10 days',

          last_activity_at =
            statement_timestamp()
              - interval '8 days',

          expires_at =
            statement_timestamp()
              - interval '1 day'

        WHERE id = ${session.id}::uuid
      `;
    }

    return session;
  }

  it('starts the standalone application context', () => {
    expect(prisma).toBeDefined();

    expect(maintenance).toBeDefined();
  });

  it('does not load the outbox worker', () => {
    expect(() => app.get(OutboxWorkerService)).toThrow();
  });

  it('completes when no sessions are available', async () => {
    expect(await maintenance.run()).toMatchObject({
      processedBatches: 1,

      expiredSessions: 0,

      stopReason: 'NO_MORE_AVAILABLE',
    });
  });

  it('processes expired sessions in multiple batches', async () => {
    await createSession(true);

    await createSession(true);

    await createSession(true);

    const active = await createSession(false);

    const result = await maintenance.run({
      batchSize: 2,

      maximumBatches: 5,
    });

    expect(result).toMatchObject({
      processedBatches: 2,

      expiredSessions: 3,

      stopReason: 'NO_MORE_AVAILABLE',
    });

    expect(
      await prisma.session.count({
        where: {
          status: SessionStatus.EXPIRED,
        },
      }),
    ).toBe(3);

    const stored = await prisma.session.findUniqueOrThrow({
      where: {
        id: active.id,
      },
    });

    expect(stored.status).toBe(SessionStatus.ACTIVE);
  });

  it('respects maximum batch limits', async () => {
    await createSession(true);

    await createSession(true);

    await createSession(true);

    const result = await maintenance.run({
      batchSize: 1,

      maximumBatches: 2,
    });

    expect(result).toMatchObject({
      processedBatches: 2,

      expiredSessions: 2,

      stopReason: 'BATCH_LIMIT',
    });

    expect(
      await prisma.session.count({
        where: {
          status: SessionStatus.ACTIVE,
        },
      }),
    ).toBe(1);
  });

  it('does not modify sessions when already aborted', async () => {
    const session = await createSession(true);

    const controller = new AbortController();

    controller.abort();

    expect(
      await maintenance.run({
        signal: controller.signal,
      }),
    ).toMatchObject({
      processedBatches: 0,

      expiredSessions: 0,

      stopReason: 'ABORTED',
    });

    const stored = await prisma.session.findUniqueOrThrow({
      where: {
        id: session.id,
      },
    });

    expect(stored.status).toBe(SessionStatus.ACTIVE);
  });
});
