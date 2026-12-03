import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';

import { Prisma } from '../../../generated/prisma/client.js';

import { RoleCode, UserStatus } from '../../../generated/prisma/enums.js';

import { PrismaService } from '../../database/prisma.service.js';

import { OutboxService } from '../../outbox/services/outbox.service.js';

import { RegistrationAccountType } from '../dto/register.dto.js';

import type { RegisterDto } from '../dto/register.dto.js';

import { REGISTRATION_RESPONSE } from '../dto/registration-response.dto.js';

import type { RegistrationResponseDto } from '../dto/registration-response.dto.js';

import { PasswordService } from './password.service.js';

import { VerificationTokenService } from './verification-token.service.js';

const REGISTRATION_ROLE_MAP = {
  [RegistrationAccountType.ADULT_LEARNER]: RoleCode.STUDENT,

  [RegistrationAccountType.PARENT]: RoleCode.PARENT,
} satisfies Record<RegistrationAccountType, RoleCode>;

@Injectable()
export class RegistrationService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(PasswordService)
    private readonly passwords: PasswordService,

    @Inject(VerificationTokenService)
    private readonly tokens: VerificationTokenService,

    @Inject(OutboxService)
    private readonly outbox: OutboxService,
  ) {}

  async register(dto: RegisterDto): Promise<RegistrationResponseDto> {
    const email = dto.email.trim().toLowerCase();

    const displayName = dto.displayName.trim();

    const roleCode = REGISTRATION_ROLE_MAP[dto.accountType];

    const passwordHash = await this.passwords.hash(dto.password);

    const token = this.tokens.generate();

    try {
      await this.prisma.$transaction(async (transaction) => {
        const role = await transaction.role.findUnique({
          where: {
            code: roleCode,
          },

          select: {
            id: true,
          },
        });

        if (!role) {
          throw new ServiceUnavailableException(
            'Registration is temporarily unavailable',
          );
        }

        const user = await transaction.user.create({
          data: {
            email,

            displayName,

            status: UserStatus.PENDING_VERIFICATION,

            credential: {
              create: {
                passwordHash,
              },
            },

            roles: {
              create: {
                roleId: role.id,
              },
            },
          },

          select: {
            id: true,
          },
        });

        const verification = await transaction.verificationToken.create({
          data: {
            userId: user.id,

            tokenHash: token.tokenHash,

            expiresAt: token.expiresAt,
          },

          select: {
            id: true,
          },
        });

        await this.outbox.enqueueEmailVerification(
          transaction,

          {
            userId: user.id,

            verificationTokenId: verification.id,

            rawToken: token.rawToken,
          },
        );
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const existingUser = await this.prisma.user.findUnique({
          where: {
            email,
          },

          select: {
            id: true,
          },
        });

        if (existingUser) {
          return { ...REGISTRATION_RESPONSE };
        }
      }

      throw error;
    }

    return { ...REGISTRATION_RESPONSE };
  }
}
