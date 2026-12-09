import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  Inject,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import { UserStatus } from '../../../generated/prisma/enums.js';

import { PrismaService } from '../../database/prisma.service.js';

import { RoleManagementRepository } from '../../authorization/repositories/role-management.repository.js';

import { acquireRoleManagementLock } from '../../authorization/utils/authorization-lock.util.js';

import { IDENTITY_PERMISSION } from '../../authorization/constants/permission.constants.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import type { UpdateSelfProfileDto } from '../dto/update-self-profile.dto.js';

export interface SelfProfileUpdateResult {
  readonly userId: string;
  readonly displayName: string;
  readonly changed: boolean;
}

@Injectable()
export class SelfProfileUpdateService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(RoleManagementRepository)
    private readonly roles: RoleManagementRepository,
  ) {}

  async update(
    principal: AuthenticatedPrincipal,
    input: UpdateSelfProfileDto,
  ): Promise<SelfProfileUpdateResult> {
    if (typeof input.displayName !== 'string') {
      throw new BadRequestException('Invalid display name');
    }

    const displayName = input.displayName.normalize('NFC').trim();

    if (
      displayName.length < 2 ||
      displayName.length > 150 ||
      /[\p{Cc}\p{Cs}]/u.test(displayName)
    ) {
      throw new BadRequestException('Invalid display name');
    }

    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          await acquireRoleManagementLock(transaction);

          await this.roles.lockUsers(
            transaction,
            principal.userId,
            principal.userId,
          );

          const user = await transaction.user.findFirst({
            where: {
              id: principal.userId,
              status: UserStatus.ACTIVE,
              deletedAt: null,
              emailVerifiedAt: {
                not: null,
              },
            },
            select: {
              id: true,
              displayName: true,
            },
          });

          if (!user) {
            throw new UnauthorizedException('Invalid or inactive user');
          }

          const activeSession = await this.roles.hasActiveSession(
            transaction,
            principal.userId,
            principal.sessionId,
          );

          if (!activeSession) {
            throw new UnauthorizedException('Authentication required');
          }

          const authorization = await this.roles.resolveAuthorization(
            transaction,
            principal.userId,
          );

          if (
            !authorization.permissions.includes(
              IDENTITY_PERMISSION.PROFILE_UPDATE_SELF,
            )
          ) {
            throw new ForbiddenException('Insufficient privileges');
          }

          if (user.displayName === displayName) {
            return {
              userId: user.id,
              displayName,
              changed: false,
            };
          }

          const updated = await transaction.user.updateMany({
            where: {
              id: principal.userId,
              status: UserStatus.ACTIVE,
              deletedAt: null,
            },
            data: {
              displayName,
            },
          });

          if (updated.count !== 1) {
            throw new UnauthorizedException('Invalid or inactive user');
          }

          return {
            userId: user.id,
            displayName,
            changed: true,
          };
        },
        {
          isolationLevel: 'ReadCommitted',
          maxWait: 5000,
          timeout: 10000,
        },
      );
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      throw new ServiceUnavailableException(
        'Profile update temporarily unavailable',
      );
    }
  }
}
