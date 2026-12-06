import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';

import { Test } from '@nestjs/testing';

import request from 'supertest';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import {
  ClientType,
  SessionStatus,
  UserStatus,
} from '../src/generated/prisma/enums.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { SessionService } from '../src/modules/session/services/session.service.js';

import { AccessTokenService } from '../src/modules/token/services/access-token.service.js';

import { RefreshTokenIssuanceService } from '../src/modules/refresh-token/services/refresh-token-issuance.service.js';

const BASE_URL = '/api/v1';

describe('Session management HTTP lifecycle', () => {
  let app: INestApplication;

  let prisma: PrismaService;

  let sessions: SessionService;

  let accessTokens: AccessTokenService;

  let refreshTokens: RefreshTokenIssuanceService;

  const createdUserIds: string[] = [];

  beforeAll(async () => {
    const databaseUrl = new URL(process.env.DATABASE_URL ?? '');

    if (
      process.env.NODE_ENV !== 'test' ||
      !['localhost', '127.0.0.1'].includes(databaseUrl.hostname) ||
      databaseUrl.pathname !== '/identity_test_db' ||
      process.env.OUTBOX_WORKER_ENABLED !== 'false'
    ) {
      throw new Error('Session management requires an isolated test database');
    }

    const { AppModule } = await import('../src/app.module.js');

    const { configureApplication } =
      await import('../src/config/app.configuration.js');

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();

    configureApplication(app);

    await app.init();

    prisma = app.get(PrismaService);

    sessions = app.get(SessionService);

    accessTokens = app.get(AccessTokenService);

    refreshTokens = app.get(RefreshTokenIssuanceService);
  });

  afterEach(async () => {
    if (prisma && createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: {
          id: {
            in: createdUserIds,
          },
        },
      });

      createdUserIds.length = 0;
    }
  });

  afterAll(async () => {
    await app?.close();
  });

  async function createUser() {
    const user = await prisma.user.create({
      data: {
        email: `session-${randomUUID()}@example.test`,

        displayName: 'Session Test User',

        status: UserStatus.ACTIVE,

        emailVerifiedAt: new Date(),
      },
    });

    createdUserIds.push(user.id);

    return user;
  }

  async function createSession(userId: string) {
    const { session, device } = await sessions.createSession({
      userId,

      clientId: randomUUID(),

      clientType: ClientType.WEB,

      displayName: 'Test Browser',
    });

    const access = await accessTokens.issue({
      userId,

      sessionId: session.id,
    });

    const refresh = await refreshTokens.issueInitialToken({
      userId,

      sessionId: session.id,
    });

    return {
      session,

      device,

      accessToken: access.accessToken,

      refreshToken: refresh.refreshToken,
    };
  }

  function authorization(token: string) {
    return `Bearer ${token}`;
  }

  it.each(['/auth/logout', '/auth/logout-all'])(
    'rejects unauthenticated POST %s',
    async (path) => {
      await request(app.getHttpServer()).post(`${BASE_URL}${path}`).expect(401);
    },
  );

  it('rejects unauthenticated session listing', async () => {
    await request(app.getHttpServer()).get(`${BASE_URL}/sessions`).expect(401);
  });

  it('rejects unauthenticated session revocation', async () => {
    await request(app.getHttpServer())
      .delete(`${BASE_URL}/sessions/${randomUUID()}`)
      .expect(401);
  });

  it('lists sessions belonging to the authenticated user', async () => {
    const user = await createUser();

    const current = await createSession(user.id);

    const other = await createSession(user.id);

    const response = await request(app.getHttpServer())
      .get(`${BASE_URL}/sessions`)
      .set(
        'Authorization',

        authorization(current.accessToken),
      )
      .expect(200)
      .expect('Cache-Control', 'no-store');

    expect(response.body.items).toHaveLength(2);

    expect(response.body.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: current.session.id,

          current: true,
        }),

        expect.objectContaining({
          id: other.session.id,

          current: false,
        }),
      ]),
    );
  });

  it('does not list another user sessions', async () => {
    const firstUser = await createUser();

    const secondUser = await createUser();

    const first = await createSession(firstUser.id);

    const second = await createSession(secondUser.id);

    const response = await request(app.getHttpServer())
      .get(`${BASE_URL}/sessions`)
      .set(
        'Authorization',

        authorization(first.accessToken),
      )
      .expect(200);

    expect(response.body.items).toHaveLength(1);

    expect(response.body.items[0].id).toBe(first.session.id);

    expect(JSON.stringify(response.body)).not.toContain(second.session.id);
  });

  it('supports session pagination', async () => {
    const user = await createUser();

    const current = await createSession(user.id);

    await createSession(user.id);

    await createSession(user.id);

    const response = await request(app.getHttpServer())
      .get(`${BASE_URL}/sessions?limit=2&offset=0`)
      .set(
        'Authorization',

        authorization(current.accessToken),
      )
      .expect(200);

    expect(response.body.items).toHaveLength(2);

    expect(response.body.hasMore).toBe(true);
  });

  it('rejects invalid pagination', async () => {
    const user = await createUser();

    const current = await createSession(user.id);

    await request(app.getHttpServer())
      .get(`${BASE_URL}/sessions?limit=1000`)
      .set(
        'Authorization',

        authorization(current.accessToken),
      )
      .expect(400);
  });

  it('rejects invalid session identifiers', async () => {
    const user = await createUser();

    const current = await createSession(user.id);

    await request(app.getHttpServer())
      .delete(`${BASE_URL}/sessions/invalid`)
      .set(
        'Authorization',

        authorization(current.accessToken),
      )
      .expect(400);
  });

  it('logs out the current session', async () => {
    const user = await createUser();

    const current = await createSession(user.id);

    const response = await request(app.getHttpServer())
      .post(`${BASE_URL}/auth/logout`)
      .set(
        'Authorization',

        authorization(current.accessToken),
      )
      .expect(200)
      .expect('Cache-Control', 'no-store');

    expect(response.body.revokedSessions).toBe(1);

    const session = await prisma.session.findUniqueOrThrow({
      where: {
        id: current.session.id,
      },
    });

    expect(session.status).toBe(SessionStatus.REVOKED);
  });

  it('rejects access tokens after logout', async () => {
    const user = await createUser();

    const current = await createSession(user.id);

    await request(app.getHttpServer())
      .post(`${BASE_URL}/auth/logout`)
      .set(
        'Authorization',

        authorization(current.accessToken),
      )
      .expect(200);

    await request(app.getHttpServer())
      .get(`${BASE_URL}/users/me`)
      .set(
        'Authorization',

        authorization(current.accessToken),
      )
      .expect(401);
  });

  it('preserves other sessions during logout', async () => {
    const user = await createUser();

    const current = await createSession(user.id);

    const other = await createSession(user.id);

    await request(app.getHttpServer())
      .post(`${BASE_URL}/auth/logout`)
      .set(
        'Authorization',

        authorization(current.accessToken),
      )
      .expect(200);

    await request(app.getHttpServer())
      .get(`${BASE_URL}/users/me`)
      .set(
        'Authorization',

        authorization(other.accessToken),
      )
      .expect(200);
  });

  it('logs out all sessions for the current user', async () => {
    const user = await createUser();

    const first = await createSession(user.id);

    const second = await createSession(user.id);

    const third = await createSession(user.id);

    const response = await request(app.getHttpServer())
      .post(`${BASE_URL}/auth/logout-all`)
      .set(
        'Authorization',

        authorization(first.accessToken),
      )
      .expect(200);

    expect(response.body.revokedSessions).toBe(3);

    for (const item of [first, second, third]) {
      await request(app.getHttpServer())
        .get(`${BASE_URL}/users/me`)
        .set(
          'Authorization',

          authorization(item.accessToken),
        )
        .expect(401);
    }
  });

  it('does not revoke another user sessions during logout-all', async () => {
    const firstUser = await createUser();

    const secondUser = await createUser();

    const first = await createSession(firstUser.id);

    const second = await createSession(secondUser.id);

    await request(app.getHttpServer())
      .post(`${BASE_URL}/auth/logout-all`)
      .set(
        'Authorization',

        authorization(first.accessToken),
      )
      .expect(200);

    await request(app.getHttpServer())
      .get(`${BASE_URL}/users/me`)
      .set(
        'Authorization',

        authorization(second.accessToken),
      )
      .expect(200);
  });

  it('revokes a specific owned session', async () => {
    const user = await createUser();

    const current = await createSession(user.id);

    const target = await createSession(user.id);

    const response = await request(app.getHttpServer())
      .delete(`${BASE_URL}/sessions/${target.session.id}`)
      .set(
        'Authorization',

        authorization(current.accessToken),
      )
      .expect(200);

    expect(response.body.revokedSessions).toBe(1);

    await request(app.getHttpServer())
      .get(`${BASE_URL}/users/me`)
      .set(
        'Authorization',

        authorization(target.accessToken),
      )
      .expect(401);

    await request(app.getHttpServer())
      .get(`${BASE_URL}/users/me`)
      .set(
        'Authorization',

        authorization(current.accessToken),
      )
      .expect(200);
  });

  it('prevents cross-user session revocation', async () => {
    const firstUser = await createUser();

    const secondUser = await createUser();

    const first = await createSession(firstUser.id);

    const second = await createSession(secondUser.id);

    const response = await request(app.getHttpServer())
      .delete(`${BASE_URL}/sessions/${second.session.id}`)
      .set(
        'Authorization',

        authorization(first.accessToken),
      )
      .expect(200);

    expect(response.body.revokedSessions).toBe(0);

    await request(app.getHttpServer())
      .get(`${BASE_URL}/users/me`)
      .set(
        'Authorization',

        authorization(second.accessToken),
      )
      .expect(200);
  });

  it('handles repeated session revocation safely', async () => {
    const user = await createUser();

    const current = await createSession(user.id);

    const target = await createSession(user.id);

    const path = `${BASE_URL}/sessions/${target.session.id}`;

    const first = await request(app.getHttpServer())
      .delete(path)
      .set(
        'Authorization',

        authorization(current.accessToken),
      )
      .expect(200);

    const second = await request(app.getHttpServer())
      .delete(path)
      .set(
        'Authorization',

        authorization(current.accessToken),
      )
      .expect(200);

    expect(first.body.revokedSessions).toBe(1);

    expect(second.body.revokedSessions).toBe(0);
  });

  it('excludes revoked sessions from session listing', async () => {
    const user = await createUser();

    const current = await createSession(user.id);

    const target = await createSession(user.id);

    await request(app.getHttpServer())
      .delete(`${BASE_URL}/sessions/${target.session.id}`)
      .set(
        'Authorization',

        authorization(current.accessToken),
      )
      .expect(200);

    const response = await request(app.getHttpServer())
      .get(`${BASE_URL}/sessions`)
      .set(
        'Authorization',

        authorization(current.accessToken),
      )
      .expect(200);

    expect(response.body.items).toHaveLength(1);

    expect(response.body.items[0].id).toBe(current.session.id);
  });

  it('rejects refresh tokens after logout', async () => {
    const user = await createUser();

    const current = await createSession(user.id);

    await request(app.getHttpServer())
      .post(`${BASE_URL}/auth/logout`)
      .set(
        'Authorization',

        authorization(current.accessToken),
      )
      .expect(200);

    await request(app.getHttpServer())
      .post(`${BASE_URL}/auth/refresh`)
      .send({
        refreshToken: current.refreshToken,
      })
      .expect(401);
  });
});
