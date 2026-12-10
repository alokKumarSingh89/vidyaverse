import {
  HttpException,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';

import {
  GuardianChildRelationshipStatus,
  UserStatus,
} from '../../../generated/prisma/enums.js';

import { PrismaService } from '../../database/prisma.service.js';

import { GUARDIAN_OPERATION } from '../constants/guardian-permissions.constants.js';

import { GuardianAuthorizationService } from './guardian-authorization.service.js';

import type {
  ChildProfileCreationResult,
  CreateChildProfileInput,
} from '../types/child-profile.types.js';

import { GuardianChildAuditAction } from '../../../generated/prisma/enums.js';

import { recordGuardianChildAudit } from '../utils/guardian-child-audit.util.js';

@Injectable()
export class ChildProfileCreationService {
  private readonly logger = new Logger(ChildProfileCreationService.name);

  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(GuardianAuthorizationService)
    private readonly authorization: GuardianAuthorizationService,
  ) {}

  async create(
    input: CreateChildProfileInput,
  ): Promise<ChildProfileCreationResult> {
    try {
      return await this.prisma.$transaction(async (transaction) => {
        const guardian = await this.authorization.authorize(
          transaction,
          input.actor,
          GUARDIAN_OPERATION.CREATE,
        );

        const user = await transaction.user.create({
          data: {
            displayName: input.displayName,
            status: UserStatus.PENDING_VERIFICATION,
          },
          select: {
            id: true,
            displayName: true,
            status: true,
            createdAt: true,
          },
        });

        await transaction.childProfile.create({
          data: {
            userId: user.id,
          },
        });

        const relationship = await transaction.guardianChildRelationship.create(
          {
            data: {
              guardianUserId: guardian.userId,
              childUserId: user.id,
              status: GuardianChildRelationshipStatus.ACTIVE,
            },
            select: {
              id: true,
              status: true,
            },
          },
        );

        await recordGuardianChildAudit(transaction, {
          relationshipId: relationship.id,
          actor: input.actor,
          action: GuardianChildAuditAction.CHILD_CREATED,
          changed: true,
        });

        return {
          userId: user.id,
          displayName: user.displayName,
          status: user.status,
          relationshipId: relationship.id,
          relationshipStatus: relationship.status,
          createdAt: user.createdAt,
        };
      });
    } catch (error: unknown) {
      if (error instanceof HttpException) {
        throw error;
      }

      this.logger.error('Child profile creation failed');

      throw new ServiceUnavailableException(
        'Child profile creation is temporarily unavailable',
      );
    }
  }
}
