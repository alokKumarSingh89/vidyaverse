import { randomUUID } from 'node:crypto';

import {
  ClientType,
  RoleCode,
  UserStatus,
} from '../../src/generated/prisma/enums.js';

import type { PrismaService } from '../../src/modules/database/prisma.service.js';

import type { SessionService } from '../../src/modules/session/services/session.service.js';

import type { AccessTokenService } from '../../src/modules/token/services/access-token.service.js';

export interface AuthenticatedTestUser {
  readonly userId: string;
  readonly sessionId: string;
  readonly deviceId: string;
  readonly accessToken: string;
}

export async function createAuthenticatedTestUser(
  prisma: PrismaService,
  sessions: SessionService,
  tokens: AccessTokenService,
  roles: readonly RoleCode[],
): Promise<AuthenticatedTestUser> {
  const userId = randomUUID();

  await prisma.$transaction(async (tx) => {
    const assignedRoles = await tx.role.findMany({
      where: {
        code: {
          in: [...new Set(roles)],
        },
      },
      select: {
        id: true,
      },
    });

    if (assignedRoles.length !== new Set(roles).size) {
      throw new Error('Test role configuration missing');
    }

    await tx.user.create({
      data: {
        id: userId,

        email: `${userId}@example.test`,

        displayName: 'Administrative E2E User',

        status: UserStatus.ACTIVE,

        emailVerifiedAt: new Date(),

        credential: {
          create: {
            passwordHash: 'integration-test-only',
          },
        },

        roles: {
          create: assignedRoles.map((role) => ({
            roleId: role.id,
          })),
        },
      },
    });
  });

  try {
    const { session, device } = await sessions.createSession({
      userId,

      clientId: randomUUID(),

      clientType: ClientType.WEB,
    });

    const token = await tokens.issue({
      userId,

      sessionId: session.id,
    });

    return {
      userId,

      sessionId: session.id,

      deviceId: device.id,

      accessToken: token.accessToken,
    };
  } catch (error) {
    await prisma.user.deleteMany({
      where: {
        id: userId,
      },
    });

    throw error;
  }
}
