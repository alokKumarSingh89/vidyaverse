import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';

import { Prisma } from '../../../generated/prisma/client.js';

import { RoleCode, UserStatus } from '../../../generated/prisma/enums.js';

import { PrismaService } from '../../database/prisma.service.js';

import { RegistrationAccountType } from '../dto/register.dto.js';

import type { RegisterDto } from '../dto/register.dto.js';

import { REGISTRATION_RESPONSE } from '../dto/registration-response.dto.js';

import type { RegistrationResponseDto } from '../dto/registration-response.dto.js';

import { PasswordService } from './password.service.js';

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
    private readonly passwordService: PasswordService,
  ) {}

  async register(dto: RegisterDto): Promise<RegistrationResponseDto> {
    const email = dto.email.trim().toLowerCase();

    const displayName = dto.displayName.trim();

    const roleCode = REGISTRATION_ROLE_MAP[dto.accountType];

    const passwordHash = await this.passwordService.hash(dto.password);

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

        await transaction.user.create({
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
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        // Confirm the requested email actually exists.
        // Do not silently swallow unrelated unique errors.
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
