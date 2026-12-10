import {
  ConflictException,
  HttpException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import {
  GuardianChildAuditAction,
  GuardianChildRelationshipStatus,
  GuardianConsentAction,
  UserStatus,
} from '../../../generated/prisma/enums.js';

import { PrismaService } from '../../database/prisma.service.js';

import { GUARDIAN_OPERATION } from '../constants/guardian-permissions.constants.js';

import type {
  GuardianConsentMutationInput,
  GuardianConsentMutationResult,
} from '../types/guardian-consent.types.js';

import {
  CONSENT_TRANSITION,
  resolveConsentTransition,
} from '../utils/guardian-consent-policy.util.js';

import { GuardianAuthorizationService } from './guardian-authorization.service.js';

const CONSENT_RECORD_SELECT = {
  id: true,
  policyVersionId: true,
  action: true,
  recordedAt: true,
} satisfies Prisma.GuardianConsentRecordSelect;

type ConsentRecord = Prisma.GuardianConsentRecordGetPayload<{
  select: typeof CONSENT_RECORD_SELECT;
}>;

@Injectable()
export class GuardianConsentService {
  private readonly logger = new Logger(GuardianConsentService.name);

  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(GuardianAuthorizationService)
    private readonly authorization: GuardianAuthorizationService,
  ) {}

  declare(
    input: GuardianConsentMutationInput,
  ): Promise<GuardianConsentMutationResult> {
    return this.mutate(input, GuardianConsentAction.DECLARED);
  }

  withdraw(
    input: GuardianConsentMutationInput,
  ): Promise<GuardianConsentMutationResult> {
    return this.mutate(input, GuardianConsentAction.WITHDRAWN);
  }

  private async mutate(
    input: GuardianConsentMutationInput,
    action: GuardianConsentAction,
  ): Promise<GuardianConsentMutationResult> {
    try {
      return await this.prisma.$transaction(async (transaction) => {
        const operation =
          action === GuardianConsentAction.DECLARED
            ? GUARDIAN_OPERATION.CONSENT_DECLARE
            : GUARDIAN_OPERATION.CONSENT_WITHDRAW;

        const guardian = await this.authorization.authorizeChild(
          transaction,
          input.actor,
          input.childUserId,
          operation,
        );

        const relationship =
          await transaction.guardianChildRelationship.findFirst({
            where: {
              guardianUserId: guardian.userId,
              childUserId: input.childUserId,
              status: GuardianChildRelationshipStatus.ACTIVE,
              endedAt: null,
            },
            select: {
              id: true,
              child: {
                select: {
                  user: {
                    select: {
                      status: true,
                      deletedAt: true,
                      email: true,
                      emailVerifiedAt: true,
                      credential: {
                        select: {
                          id: true,
                        },
                      },
                      roles: {
                        take: 1,
                        select: {
                          roleId: true,
                        },
                      },
                    },
                  },
                },
              },
            },
          });

        if (!relationship) {
          throw new NotFoundException('Child profile not found');
        }

        const child = relationship.child.user;

        if (action === GuardianConsentAction.DECLARED) {
          if (child.deletedAt !== null) {
            throw new ConflictException(
              'Cannot declare consent for a deleted child profile',
            );
          }

          if (
            child.status !== UserStatus.PENDING_VERIFICATION ||
            child.email !== null ||
            child.emailVerifiedAt !== null ||
            child.credential !== null ||
            child.roles.length > 0
          ) {
            throw new ConflictException(
              'Child profile is not eligible for guardian consent declaration',
            );
          }
        }

        const policy = await transaction.consentPolicyVersion.findUnique({
          where: {
            id: input.policyVersionId,
          },
          select: {
            id: true,
          },
        });

        if (!policy) {
          throw new NotFoundException('Consent policy version not found');
        }

        const current = await transaction.guardianConsentRecord.findFirst({
          where: {
            relationshipId: relationship.id,
            policyVersionId: policy.id,
          },
          orderBy: {
            eventSequence: 'desc',
          },
          select: CONSENT_RECORD_SELECT,
        });

        const transition = resolveConsentTransition(
          current?.action ?? null,
          action,
        );

        if (transition === CONSENT_TRANSITION.UNCHANGED && current) {
          return this.mapResult(current, false);
        }

        const record = await transaction.guardianConsentRecord.create({
          data: {
            relationshipId: relationship.id,
            policyVersionId: policy.id,
            actorUserId: guardian.userId,
            actorSessionId: input.actor.sessionId,
            action,
          },
          select: CONSENT_RECORD_SELECT,
        });

        await transaction.guardianChildAuditEvent.create({
          data: {
            relationshipId: relationship.id,
            actorUserId: guardian.userId,
            actorSessionId: input.actor.sessionId,
            action:
              action === GuardianConsentAction.DECLARED
                ? GuardianChildAuditAction.CONSENT_DECLARED
                : GuardianChildAuditAction.CONSENT_WITHDRAWN,
            changed: true,
          },
        });

        return this.mapResult(record, true);
      });
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      this.logger.error('Guardian consent operation failed');

      throw new ServiceUnavailableException(
        'Guardian consent operation unavailable',
      );
    }
  }

  private mapResult(
    record: ConsentRecord,
    changed: boolean,
  ): GuardianConsentMutationResult {
    return {
      recordId: record.id,
      policyVersionId: record.policyVersionId,
      action: record.action,
      recordedAt: record.recordedAt,
      changed,
    };
  }
}
