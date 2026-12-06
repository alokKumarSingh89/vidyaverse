import { randomUUID } from 'node:crypto';

import { UnauthorizedException } from '@nestjs/common';

import { Test, type TestingModule } from '@nestjs/testing';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { UserStatus } from '../../../generated/prisma/enums.js';

import { PrismaService } from '../../database/prisma.service.js';

import { SessionService } from '../../session/services/session.service.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import { ProfileService } from './profile.service.js';

describe('ProfileService', () => {
  let moduleRef: TestingModule;

  let service: ProfileService;

  const findFirst = vi.fn();

  const requireActiveSession = vi.fn();

  const now = new Date();

  const principal: AuthenticatedPrincipal = {
    userId: randomUUID(),

    sessionId: randomUUID(),

    tokenId: randomUUID(),

    issuedAt: Math.floor(now.getTime() / 1000),

    expiresAt: Math.floor(now.getTime() / 1000) + 300,
  };

  const user = {
    id: principal.userId,

    email: 'learner@example.test',

    displayName: 'Test Learner',

    emailVerifiedAt: now,

    createdAt: now,
  };

  const session = {
    id: principal.sessionId,

    deviceId: randomUUID(),

    authenticatedAt: now,

    lastActivityAt: now,

    expiresAt: new Date(now.getTime() + 7 * 86400000),

    absoluteExpiresAt: new Date(now.getTime() + 30 * 86400000),
  };

  beforeEach(async () => {
    findFirst.mockReset();

    requireActiveSession.mockReset();

    findFirst.mockResolvedValue(user);

    requireActiveSession.mockResolvedValue(session);

    moduleRef = await Test.createTestingModule({
      providers: [
        ProfileService,

        {
          provide: PrismaService,

          useValue: {
            user: {
              findFirst,
            },
          },
        },

        {
          provide: SessionService,

          useValue: {
            requireActiveSession,
          },
        },
      ],
    }).compile();

    service = moduleRef.get(ProfileService);
  });

  afterEach(async () => {
    await moduleRef?.close();
  });

  it('returns the current user profile', async () => {
    const result = await service.getCurrentUser(principal);

    expect(result.user).toEqual({
      id: user.id,

      email: user.email,

      displayName: user.displayName,

      emailVerified: true,

      createdAt: now.toISOString(),
    });
  });

  it('returns the current session', async () => {
    const result = await service.getCurrentUser(principal);

    expect(result.session).toEqual({
      id: session.id,

      deviceId: session.deviceId,

      authenticatedAt: session.authenticatedAt.toISOString(),

      lastActivityAt: session.lastActivityAt.toISOString(),

      expiresAt: session.expiresAt.toISOString(),

      absoluteExpiresAt: session.absoluteExpiresAt.toISOString(),
    });
  });

  it('validates the session using the authenticated principal', async () => {
    await service.getCurrentUser(principal);

    expect(requireActiveSession).toHaveBeenCalledExactlyOnceWith({
      userId: principal.userId,

      sessionId: principal.sessionId,
    });
  });

  it('queries only the authenticated active user', async () => {
    await service.getCurrentUser(principal);

    expect(findFirst).toHaveBeenCalledWith({
      where: {
        id: principal.userId,

        status: UserStatus.ACTIVE,

        emailVerifiedAt: {
          not: null,
        },
      },

      select: {
        id: true,

        email: true,

        displayName: true,

        emailVerifiedAt: true,

        createdAt: true,
      },
    });
  });

  it('rejects missing or inactive users', async () => {
    findFirst.mockResolvedValue(null);

    await expect(service.getCurrentUser(principal)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('rejects revoked sessions', async () => {
    requireActiveSession.mockRejectedValue(new UnauthorizedException());

    await expect(service.getCurrentUser(principal)).rejects.toThrow(
      UnauthorizedException,
    );

    expect(findFirst).not.toHaveBeenCalled();
  });

  it('does not expose sensitive user fields', async () => {
    findFirst.mockResolvedValue({
      ...user,

      passwordHash: 'sensitive',

      credential: {
        passwordHash: 'sensitive',
      },

      refreshToken: 'sensitive',
    });

    const result = await service.getCurrentUser(principal);

    expect(result.user).not.toHaveProperty('passwordHash');

    expect(result.user).not.toHaveProperty('credential');

    expect(result.user).not.toHaveProperty('refreshToken');
  });

  it('does not expose sensitive session fields', async () => {
    requireActiveSession.mockResolvedValue({
      ...session,

      refreshTokenHash: 'sensitive',

      revokedAt: null,

      userId: principal.userId,
    });

    const result = await service.getCurrentUser(principal);

    expect(result.session).not.toHaveProperty('refreshTokenHash');

    expect(result.session).not.toHaveProperty('revokedAt');

    expect(result.session).not.toHaveProperty('userId');
  });

  it('supports nullable email addresses', async () => {
    findFirst.mockResolvedValue({
      ...user,

      email: null,
    });

    const result = await service.getCurrentUser(principal);

    expect(result.user.email).toBeNull();
  });

  it('propagates unexpected database errors', async () => {
    findFirst.mockRejectedValue(new Error('Database unavailable'));

    await expect(service.getCurrentUser(principal)).rejects.toThrow(
      'Database unavailable',
    );
  });
});
