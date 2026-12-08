import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { PrismaClient } from '../src/generated/prisma/client.js';

import {
  CurriculumStatus,
  CurriculumPublicationAuditAction,
} from '../src/generated/prisma/enums.js';

import { PublicationAuditRepository } from '../src/modules/publishing/repositories/publication-audit.repository.js';

import { PublicationAuditService } from '../src/modules/publishing/services/publication-audit.service.js';

import { createTestDatabase } from './helpers/test-database.js';

import { withRollbackTransaction } from './helpers/rollback-transaction.js';

describe('Publication audit - PostgreSQL', () => {
  let prisma: PrismaClient;

  const repository = new PublicationAuditRepository();

  const audit = new PublicationAuditService(repository);

  function input() {
    return {
      curriculumId: randomUUID(),
      curriculumVersionId: randomUUID(),
      actorUserId: randomUUID(),
      operationId: randomUUID(),
      previousStatus: CurriculumStatus.APPROVED,
      resultingStatus: CurriculumStatus.PUBLISHED,
    };
  }

  beforeAll(async () => {
    prisma = createTestDatabase();

    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  it('persists publication audit events', async () => {
    await withRollbackTransaction(prisma, async (tx) => {
      const event = input();

      await audit.recordTransition(tx, event);

      const persisted = await tx.curriculumPublicationAuditEvent.findFirstOrThrow({
        where: {
          operationId: event.operationId,
        },
      });

      expect(persisted).toMatchObject({
        ...event,
        action: CurriculumPublicationAuditAction.PUBLISHED,
        replacementVersionId: null,
      });

      expect(persisted.createdAt).toBeInstanceOf(Date);
    });
  });

  it('rejects audit updates', async () => {
    await expect(
      withRollbackTransaction(prisma, async (tx) => {
        const event = input();

        await audit.recordTransition(tx, event);

        const persisted = await tx.curriculumPublicationAuditEvent.findFirstOrThrow({
          where: {
            operationId: event.operationId,
          },
        });

        await tx.curriculumPublicationAuditEvent.update({
          where: {
            id: persisted.id,
          },
          data: {
            actorUserId: randomUUID(),
          },
        });
      }),
    ).rejects.toThrow(/append-only/i);
  });

  it('rejects audit deletion', async () => {
    await expect(
      withRollbackTransaction(prisma, async (tx) => {
        const event = input();

        await audit.recordTransition(tx, event);

        await tx.curriculumPublicationAuditEvent.deleteMany({
          where: {
            operationId: event.operationId,
          },
        });
      }),
    ).rejects.toThrow(/append-only/i);
  });

  it('rejects invalid audit transitions', async () => {
    await expect(
      withRollbackTransaction(prisma, async (tx) => {
        await repository.append(tx, {
          ...input(),
          previousStatus: CurriculumStatus.DRAFT,
          action: CurriculumPublicationAuditAction.PUBLISHED,
        });
      }),
    ).rejects.toThrow(/publication_audit_transition_valid/i);
  });

  it('rejects duplicate operation events', async () => {
    await expect(
      withRollbackTransaction(prisma, async (tx) => {
        const event = input();

        await audit.recordTransition(tx, event);

        await audit.recordTransition(tx, event);
      }),
    ).rejects.toMatchObject({
      code: 'P2002',
    });
  });

  it('correlates publication and superseded events', async () => {
    await withRollbackTransaction(prisma, async (tx) => {
      const event = input();

      await audit.recordTransition(tx, event);

      await audit.recordSuperseded(tx, {
        curriculumId: event.curriculumId,
        curriculumVersionId: randomUUID(),
        replacementVersionId: event.curriculumVersionId,
        actorUserId: event.actorUserId,
        operationId: event.operationId,
      });

      const events = await tx.curriculumPublicationAuditEvent.findMany({
        where: {
          operationId: event.operationId,
        },
      });

      expect(events).toHaveLength(2);

      expect(events).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            action: CurriculumPublicationAuditAction.PUBLISHED,
          }),
          expect.objectContaining({
            action: CurriculumPublicationAuditAction.SUPERSEDED,
            replacementVersionId: event.curriculumVersionId,
          }),
        ]),
      );
    });
  });

  it('rolls back audit events when transaction fails', async () => {
    const event = input();

    const failure = new Error('Simulated transaction failure');

    await expect(
      prisma.$transaction(async (tx) => {
        await audit.recordTransition(tx, event);

        throw failure;
      }),
    ).rejects.toBe(failure);

    expect(
      await prisma.curriculumPublicationAuditEvent.count({
        where: {
          operationId: event.operationId,
        },
      }),
    ).toBe(0);
  });
});
