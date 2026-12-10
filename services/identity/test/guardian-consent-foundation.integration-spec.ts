import { randomUUID } from 'node:crypto';

import { Test } from '@nestjs/testing';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { TestingModule } from '@nestjs/testing';

import type { Prisma } from '../src/generated/prisma/client.js';

import {
  GuardianChildAuditAction,
  GuardianConsentAction,
  UserStatus,
} from '../src/generated/prisma/enums.js';

import { AppModule } from '../src/app.module.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { assertUserAdministrationTestEnvironment } from './helpers/user-administration-permission-test-fixture.js';

describe('Guardian consent database foundation', () => {
  let moduleRef: TestingModule;
  let prisma: PrismaService;

  const rollback = new Error('Guardian consent fixture rollback');

  beforeAll(async () => {
    assertUserAdministrationTestEnvironment();

    moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    await moduleRef.init();

    prisma = moduleRef.get(PrismaService);
  });

  afterAll(async () => {
    await moduleRef?.close();
  });

  async function withRollback(
    callback: (transaction: Prisma.TransactionClient) => Promise<void>,
  ): Promise<void> {
    try {
      await prisma.$transaction(async (transaction) => {
        await callback(transaction);

        throw rollback;
      });
    } catch (error) {
      if (error !== rollback) {
        throw error;
      }
    }
  }

  async function createFixture(transaction: Prisma.TransactionClient) {
    const guardian = await transaction.user.create({
      data: {
        email: `${randomUUID()}@example.test`,
        displayName: 'Test Guardian',
        status: UserStatus.ACTIVE,
        emailVerifiedAt: new Date(),
      },
    });

    const child = await transaction.user.create({
      data: {
        displayName: 'Test Child',
        status: UserStatus.PENDING_VERIFICATION,
      },
    });

    await transaction.childProfile.create({
      data: {
        userId: child.id,
      },
    });

    const relationship = await transaction.guardianChildRelationship.create({
      data: {
        guardianUserId: guardian.id,
        childUserId: child.id,
      },
    });

    const policy = await transaction.consentPolicyVersion.create({
      data: {
        policyCode: `test-policy-${randomUUID()}`,
        version: '1.0',
        documentHash: 'a'.repeat(64),
      },
    });

    const consentData = {
      relationshipId: relationship.id,
      policyVersionId: policy.id,
      actorUserId: guardian.id,
      actorSessionId: randomUUID(),
      action: GuardianConsentAction.DECLARED,
    };

    return {
      guardian,
      child,
      relationship,
      policy,
      consentData,
    };
  }

  it('stores a versioned guardian consent declaration', async () => {
    await withRollback(async (transaction) => {
      const fixture = await createFixture(transaction);

      const record = await transaction.guardianConsentRecord.create({
        data: fixture.consentData,
      });

      expect(record.relationshipId).toBe(fixture.relationship.id);

      expect(record.policyVersionId).toBe(fixture.policy.id);

      expect(record.action).toBe(GuardianConsentAction.DECLARED);

      expect(record.recordedAt).toBeInstanceOf(Date);
    });
  });

  it('preserves declaration history after withdrawal', async () => {
    await withRollback(async (transaction) => {
      const fixture = await createFixture(transaction);

      const declaration = await transaction.guardianConsentRecord.create({
        data: fixture.consentData,
      });

      const withdrawal = await transaction.guardianConsentRecord.create({
        data: {
          ...fixture.consentData,
          action: GuardianConsentAction.WITHDRAWN,
        },
      });

      expect(withdrawal.id).not.toBe(declaration.id);

      const records = await transaction.guardianConsentRecord.findMany({
        where: {
          relationshipId: fixture.relationship.id,
          policyVersionId: fixture.policy.id,
        },
      });

      expect(records).toHaveLength(2);

      expect(records.map((record) => record.action)).toEqual(
        expect.arrayContaining([
          GuardianConsentAction.DECLARED,
          GuardianConsentAction.WITHDRAWN,
        ]),
      );
    });
  });

  it('supports multiple versions of the same policy', async () => {
    await withRollback(async (transaction) => {
      const fixture = await createFixture(transaction);

      const nextVersion = await transaction.consentPolicyVersion.create({
        data: {
          policyCode: fixture.policy.policyCode,
          version: '2.0',
          documentHash: 'b'.repeat(64),
        },
      });

      expect(nextVersion.id).not.toBe(fixture.policy.id);

      await transaction.guardianConsentRecord.create({
        data: fixture.consentData,
      });

      await transaction.guardianConsentRecord.create({
        data: {
          ...fixture.consentData,
          policyVersionId: nextVersion.id,
        },
      });

      expect(
        await transaction.guardianConsentRecord.count({
          where: {
            relationshipId: fixture.relationship.id,
          },
        }),
      ).toBe(2);
    });
  });

  it('does not activate a child when recording consent', async () => {
    await withRollback(async (transaction) => {
      const fixture = await createFixture(transaction);

      await transaction.guardianConsentRecord.create({
        data: fixture.consentData,
      });

      const child = await transaction.user.findUniqueOrThrow({
        where: {
          id: fixture.child.id,
        },
        include: {
          credential: true,
          roles: true,
        },
      });

      expect(child.status).toBe(UserStatus.PENDING_VERIFICATION);

      expect(child.email).toBeNull();
      expect(child.credential).toBeNull();
      expect(child.roles).toHaveLength(0);
    });
  });

  it('stores dedicated guardian-child audit history', async () => {
    await withRollback(async (transaction) => {
      const fixture = await createFixture(transaction);

      const event = await transaction.guardianChildAuditEvent.create({
        data: {
          relationshipId: fixture.relationship.id,
          actorUserId: fixture.guardian.id,
          actorSessionId: randomUUID(),
          action: GuardianChildAuditAction.CHILD_CREATED,
          changed: true,
        },
      });

      expect(event.relationshipId).toBe(fixture.relationship.id);

      expect(event.actorUserId).toBe(fixture.guardian.id);

      expect(event.changed).toBe(true);

      expect(event.createdAt).toBeInstanceOf(Date);
    });
  });

  it('preserves consent history after a relationship ends', async () => {
    await withRollback(async (transaction) => {
      const fixture = await createFixture(transaction);

      const record = await transaction.guardianConsentRecord.create({
        data: fixture.consentData,
      });

      await transaction.guardianChildRelationship.update({
        where: {
          id: fixture.relationship.id,
        },
        data: {
          status: 'ENDED',
          endedAt: new Date(),
        },
      });

      expect(
        await transaction.guardianConsentRecord.findUnique({
          where: { id: record.id },
        }),
      ).toEqual(record);
    });
  });

  it('preserves audit history after child soft deletion', async () => {
    await withRollback(async (transaction) => {
      const fixture = await createFixture(transaction);

      const event = await transaction.guardianChildAuditEvent.create({
        data: {
          relationshipId: fixture.relationship.id,
          actorUserId: fixture.guardian.id,
          actorSessionId: randomUUID(),
          action: GuardianChildAuditAction.CHILD_CREATED,
          changed: true,
        },
      });

      await transaction.user.update({
        where: {
          id: fixture.child.id,
        },
        data: {
          status: UserStatus.DEACTIVATED,
          deletedAt: new Date(),
          deletedByUserId: fixture.guardian.id,
          deletionSource: 'GUARDIAN',
          deletionReason: 'Guardian requested profile closure',
          statusBeforeDeletion: UserStatus.PENDING_VERIFICATION,
        },
      });

      expect(
        await transaction.guardianChildAuditEvent.findUnique({
          where: { id: event.id },
        }),
      ).toEqual(event);
    });
  });

  it('rolls back consent when audit insertion fails', async () => {
    let recordId: string | undefined;
    let relationshipId: string | undefined;

    const invalidRelationshipId = randomUUID();

    await expect(
      prisma.$transaction(async (transaction) => {
        const fixture = await createFixture(transaction);

        relationshipId = fixture.relationship.id;

        const record = await transaction.guardianConsentRecord.create({
          data: fixture.consentData,
        });

        recordId = record.id;

        await transaction.guardianChildAuditEvent.create({
          data: {
            relationshipId: invalidRelationshipId,
            actorUserId: fixture.guardian.id,
            actorSessionId: randomUUID(),
            action: GuardianChildAuditAction.CONSENT_DECLARED,
            changed: true,
          },
        });
      }),
    ).rejects.toMatchObject({
      code: 'P2003',
    });

    expect(recordId).toBeDefined();
    expect(relationshipId).toBeDefined();

    expect(
      await prisma.guardianConsentRecord.findUnique({
        where: {
          id: recordId!,
        },
      }),
    ).toBeNull();

    expect(
      await prisma.guardianChildRelationship.findUnique({
        where: {
          id: relationshipId!,
        },
      }),
    ).toBeNull();
  });

  it('rolls back child creation when guardian audit insertion fails', async () => {
    let childUserId: string | undefined;

    await expect(
      prisma.$transaction(async (transaction) => {
        const fixture = await createFixture(transaction);

        childUserId = fixture.child.id;

        await transaction.guardianChildAuditEvent.create({
          data: {
            relationshipId: randomUUID(),
            actorUserId: fixture.guardian.id,
            actorSessionId: randomUUID(),
            action: GuardianChildAuditAction.CHILD_CREATED,
            changed: true,
          },
        });
      }),
    ).rejects.toMatchObject({
      code: 'P2003',
    });

    expect(childUserId).toBeDefined();

    expect(
      await prisma.user.findUnique({
        where: {
          id: childUserId!,
        },
      }),
    ).toBeNull();

    expect(
      await prisma.childProfile.findUnique({
        where: {
          userId: childUserId!,
        },
      }),
    ).toBeNull();
  });

  it('prevents deletion of relationships with consent history', async () => {
    let reachedDeletion = false;

    await expect(
      prisma.$transaction(async (transaction) => {
        const fixture = await createFixture(transaction);

        await transaction.guardianConsentRecord.create({
          data: fixture.consentData,
        });

        reachedDeletion = true;

        await transaction.guardianChildRelationship.delete({
          where: {
            id: fixture.relationship.id,
          },
        });
      }),
    ).rejects.toMatchObject({
      code: 'P2003',
    });

    expect(reachedDeletion).toBe(true);
  });

  it('prevents deletion of relationships with audit history', async () => {
    let reachedDeletion = false;

    await expect(
      prisma.$transaction(async (transaction) => {
        const fixture = await createFixture(transaction);

        await transaction.guardianChildAuditEvent.create({
          data: {
            relationshipId: fixture.relationship.id,
            actorUserId: fixture.guardian.id,
            actorSessionId: randomUUID(),
            action: GuardianChildAuditAction.CHILD_CREATED,
            changed: true,
          },
        });

        reachedDeletion = true;

        await transaction.guardianChildRelationship.delete({
          where: {
            id: fixture.relationship.id,
          },
        });
      }),
    ).rejects.toMatchObject({
      code: 'P2003',
    });

    expect(reachedDeletion).toBe(true);
  });

  it('prevents deletion of referenced consent policy versions', async () => {
    let reachedDeletion = false;

    await expect(
      prisma.$transaction(async (transaction) => {
        const fixture = await createFixture(transaction);

        await transaction.guardianConsentRecord.create({
          data: fixture.consentData,
        });

        reachedDeletion = true;

        await transaction.consentPolicyVersion.delete({
          where: {
            id: fixture.policy.id,
          },
        });
      }),
    ).rejects.toMatchObject({
      code: 'P2003',
    });

    expect(reachedDeletion).toBe(true);
  });

  it('assigns deterministic consent event sequences', async () => {
    await withRollback(async (transaction) => {
      const fixture = await createFixture(transaction);

      const recordedAt = new Date();

      const declaration = await transaction.guardianConsentRecord.create({
        data: {
          ...fixture.consentData,
          recordedAt,
        },
      });

      const withdrawal = await transaction.guardianConsentRecord.create({
        data: {
          ...fixture.consentData,
          recordedAt,
          action: GuardianConsentAction.WITHDRAWN,
        },
      });

      expect(withdrawal.eventSequence).toBeGreaterThan(
        declaration.eventSequence,
      );

      const latest = await transaction.guardianConsentRecord.findFirst({
        where: {
          relationshipId: fixture.relationship.id,
          policyVersionId: fixture.policy.id,
        },
        orderBy: {
          eventSequence: 'desc',
        },
      });

      expect(latest?.id).toBe(withdrawal.id);
    });
  });

  describe('Consent policy database constraints', () => {
    it.each([
      {
        policyCode: '',
      },
      {
        policyCode: '   ',
      },
      {
        version: '',
      },
      {
        version: '   ',
      },
      {
        documentHash: 'invalid-hash',
      },
      {
        documentHash: 'a'.repeat(63),
      },
      {
        documentHash: 'A'.repeat(64),
      },
      {
        documentHash: 'g'.repeat(64),
      },
    ])('rejects invalid policy data: %j', async (overrides) => {
      await expect(
        prisma.$transaction(async (transaction) => {
          await transaction.consentPolicyVersion.create({
            data: {
              policyCode: `test-policy-${randomUUID()}`,
              version: '1.0',
              documentHash: 'a'.repeat(64),
              ...overrides,
            },
          });

          throw rollback;
        }),
      ).rejects.toMatchObject({
        code: expect.stringMatching(/^P[0-9]{4}$/),
      });
    });

    it('rejects duplicate policy code and version', async () => {
      let reachedDuplicate = false;

      await expect(
        prisma.$transaction(async (transaction) => {
          const fixture = await createFixture(transaction);

          reachedDuplicate = true;

          await transaction.consentPolicyVersion.create({
            data: {
              policyCode: fixture.policy.policyCode,
              version: fixture.policy.version,
              documentHash: 'b'.repeat(64),
            },
          });
        }),
      ).rejects.toMatchObject({
        code: 'P2002',
      });

      expect(reachedDuplicate).toBe(true);
    });
  });

  it('rolls back consent and audit fixtures', async () => {
    let recordId: string | undefined;

    await withRollback(async (transaction) => {
      const fixture = await createFixture(transaction);

      const record = await transaction.guardianConsentRecord.create({
        data: fixture.consentData,
      });

      recordId = record.id;
    });

    expect(recordId).toBeDefined();

    expect(
      await prisma.guardianConsentRecord.findUnique({
        where: { id: recordId! },
      }),
    ).toBeNull();
  });
});
