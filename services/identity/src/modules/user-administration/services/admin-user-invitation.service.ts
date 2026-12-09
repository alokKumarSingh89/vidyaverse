import { ConflictException, Inject, Injectable } from '@nestjs/common';

import { Prisma } from '../../../generated/prisma/client.js';

import {
  AccountLifecycleAction,
  UserStatus,
} from '../../../generated/prisma/enums.js';

import { PrismaService } from '../../database/prisma.service.js';

import { VerificationTokenService } from '../../auth/services/verification-token.service.js';

import { OutboxService } from '../../outbox/services/outbox.service.js';

import { IDENTITY_PERMISSION } from '../../authorization/constants/permission.constants.js';

import { acquireRoleManagementLock } from '../../authorization/utils/authorization-lock.util.js';

import { AdminActorAuthorizationService } from './admin-actor-authorization.service.js';

import type { CreateAdminUserDto } from '../dto/create-admin-user.dto.js';

import type { UserAdministrationActor } from '../types/user-administration.types.js';

export interface AdminUserInvitationResult {
  userId: string;
  email: string;
  displayName: string;
  status: UserStatus;
  invitationStatus: 'QUEUED';
}

@Injectable()
export class AdminUserInvitationService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(AdminActorAuthorizationService)
    private readonly actorAuthorization: AdminActorAuthorizationService,

    @Inject(VerificationTokenService)
    private readonly verificationTokens: VerificationTokenService,

    @Inject(OutboxService)
    private readonly outbox: OutboxService,
  ) {}

  async invite(
    actor: UserAdministrationActor,
    dto: CreateAdminUserDto,
  ): Promise<AdminUserInvitationResult> {
    const email = dto.email.trim().toLowerCase();

    const displayName = dto.displayName.trim();

    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          await acquireRoleManagementLock(transaction);

          await this.actorAuthorization.authorize(
            transaction,
            actor,
            IDENTITY_PERMISSION.USER_CREATE,
          );

          const existingUser = await transaction.user.findUnique({
            where: { email },
            select: { id: true },
          });

          if (existingUser) {
            throw new ConflictException('Email address is unavailable');
          }

          const generated = this.verificationTokens.generate();

          const user = await transaction.user.create({
            data: {
              email,
              displayName,
              status: UserStatus.PENDING_VERIFICATION,
            },
            select: {
              id: true,
              email: true,
              displayName: true,
              status: true,
            },
          });

          const token = await transaction.verificationToken.create({
            data: {
              userId: user.id,
              tokenHash: generated.tokenHash,
              expiresAt: generated.expiresAt,
            },
            select: {
              id: true,
            },
          });

          await this.outbox.enqueueEmailVerification(transaction, {
            userId: user.id,
            verificationTokenId: token.id,
            rawToken: generated.rawToken,
          });

          await transaction.accountLifecycleAuditEvent.create({
            data: {
              action: AccountLifecycleAction.ACCOUNT_INVITED,
              actorUserId: actor.userId,
              actorSessionId: actor.sessionId,
              targetUserId: user.id,
              previousStatus: UserStatus.PENDING_VERIFICATION,
              resultingStatus: UserStatus.PENDING_VERIFICATION,
              reason: 'Administrative account invitation',
              changed: true,
              revokedSessions: 0,
            },
            select: {
              id: true,
            },
          });

          return {
            userId: user.id,
            email: user.email,
            displayName: user.displayName,
            status: user.status,
            invitationStatus: 'QUEUED',
          };
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
          maxWait: 5000,
          timeout: 10000,
        },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const existingUser = await this.prisma.user.findUnique({
          where: { email },
          select: { id: true },
        });

        if (existingUser) {
          throw new ConflictException('Email address is unavailable');
        }
      }

      throw error;
    }
  }
}
