import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';

import { UserStatus } from '../../../generated/prisma/enums.js';

import { PrismaService } from '../../database/prisma.service.js';

import {
  DUMMY_PASSWORD_HASH,
  LOGIN_POLICY,
} from '../constants/login.constants.js';

import type {
  VerifiedCredentials,
  VerifyCredentialsInput,
} from '../types/login.types.js';

import { PasswordService } from './password.service.js';

@Injectable()
export class CredentialVerificationService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(DUMMY_PASSWORD_HASH)
    private readonly dummyPasswordHash: string,

    @Inject(PasswordService)
    private readonly passwords: PasswordService,
  ) {}

  async verify(input: VerifyCredentialsInput): Promise<VerifiedCredentials> {
    const email = input.email.trim().toLowerCase();

    const passwordLength = Array.from(input.password).length;

    if (
      email.length === 0 ||
      email.length > LOGIN_POLICY.maximumEmailLength ||
      passwordLength === 0 ||
      passwordLength > LOGIN_POLICY.maximumPasswordLength
    ) {
      throw this.invalidCredentials();
    }

    const user = await this.prisma.user.findUnique({
      where: {
        email,
      },

      select: {
        id: true,

        status: true,

        authVersion: true,

        emailVerifiedAt: true,

        childProfile: {
          select: {
            userId: true,
          },
        },

        credential: {
          select: {
            id: true,
            passwordHash: true,
            passwordChangedAt: true,
          },
        },
      },
    });

    const eligible =
      user !== null &&
      user.childProfile === null &&
      user.status === UserStatus.ACTIVE &&
      user.emailVerifiedAt !== null &&
      user.credential !== null;

    const passwordHash =
      eligible && user.credential
        ? user.credential.passwordHash
        : this.dummyPasswordHash;

    const passwordMatches = await this.passwords.verify(
      input.password,
      passwordHash,
    );

    if (!eligible || !passwordMatches || !user.credential) {
      throw this.invalidCredentials();
    }

    return {
      userId: user.id,

      authVersion: user.authVersion,

      credentialId: user.credential.id,

      passwordHash: user.credential.passwordHash,

      passwordChangedAt: user.credential.passwordChangedAt,
    };
  }

  private invalidCredentials(): UnauthorizedException {
    return new UnauthorizedException(LOGIN_POLICY.invalidCredentialsMessage);
  }
}
