import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';

import { Test } from '@nestjs/testing';

import request from 'supertest';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { configureApplication } from '../src/config/app.configuration.js';

import { ClientType, UserStatus } from '../src/generated/prisma/enums.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { SessionService } from '../src/modules/session/services/session.service.js';

import { SessionRevocationService } from '../src/modules/session/services/session-revocation.service.js';

import { AccessTokenService } from '../src/modules/token/services/access-token.service.js';

describe('Application authentication E2E', () => {
  let app: INestApplication;

  let prisma: PrismaService;

  let sessions: SessionService;

  let revocation: SessionRevocationService;

  let accessTokens: AccessTokenService;

  const createdUserIds: string[] = [];

  beforeAll(async () => {
    const databaseUrl = new URL(process.env.DATABASE_URL ?? '');

    if (
      process.env.NODE_ENV !== 'test' ||
      !['localhost', '127.0.0.1'].includes(databaseUrl.hostname) ||
      databaseUrl.pathname !== '/identity_test_db' ||
      process.env.OUTBOX_WORKER_ENABLED !== 'false'
    ) {
      throw new Error(
        'Application authentication E2E tests require an isolated test environment',
      );
    }

    const { AppModule } = await import('../src/app.module.js');

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();

    configureApplication(app);

    await app.init();

    prisma = app.get(PrismaService);

    sessions = app.get(SessionService);

    revocation = app.get(SessionRevocationService);

    accessTokens = app.get(AccessTokenService);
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

  async function createFixture() {
    const user = await prisma.user.create({
      data: {
        email: `app-auth-${randomUUID()}@example.test`,

        displayName: 'Application Test Learner',

        status: UserStatus.ACTIVE,

        emailVerifiedAt: new Date(),
      },
    });

    createdUserIds.push(user.id);

    const { device, session } = await sessions.createSession({
      userId: user.id,

      clientId: randomUUID(),

      clientType: ClientType.WEB,
    });

    const issued = await accessTokens.issue({
      userId: user.id,

      sessionId: session.id,
    });

    return {
      user,
      device,
      session,
      token: issued.accessToken,
    };
  }

  function profileRequest(token?: string) {
    const httpRequest = request(app.getHttpServer()).get('/api/v1/users/me');

    if (token !== undefined) {
      httpRequest.set('Authorization', `Bearer ${token}`);
    }

    return httpRequest;
  }

  it('exposes liveness without authentication', async () => {
    await request(app.getHttpServer()).get('/api/v1/health/live').expect(200);
  });

  it('exposes readiness without authentication', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/health/ready')
      .expect(200)
      .expect('Cache-Control', 'no-store');
  });

  it.each(['register', 'verify-email', 'resend-verification'])(
    'allows public validation for %s',
    async (endpoint) => {
      await request(app.getHttpServer())
        .post(`/api/v1/auth/${endpoint}`)
        .send({})
        .expect(400);
    },
  );

  it('publishes public JWKS at the root endpoint', async () => {
    const response = await request(app.getHttpServer())
      .get('/.well-known/jwks.json')
      .expect(200);

    expect(response.body.keys).toHaveLength(1);

    expect(response.body.keys[0].alg).toBe('RS256');

    expect(response.body.keys[0].kty).toBe('RSA');

    expect(response.body.keys[0]).not.toHaveProperty('d');
  });

  it('supports conditional JWKS requests', async () => {
    const response = await request(app.getHttpServer())
      .get('/.well-known/jwks.json')
      .expect(200);

    expect(response.headers.etag).toBeDefined();

    await request(app.getHttpServer())
      .get('/.well-known/jwks.json')
      .set('If-None-Match', response.headers.etag)
      .expect(304);
  });

  it('does not publish JWKS under the API prefix', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/.well-known/jwks.json')
      .expect(404);
  });

  it('protects the profile endpoint by default', async () => {
    await profileRequest()
      .expect(401)
      .expect('WWW-Authenticate', 'Bearer realm="vidyaverse"');
  });

  it('rejects malformed JWT credentials', async () => {
    await profileRequest('invalid-token').expect(401);
  });

  it('returns the authenticated profile', async () => {
    const fixture = await createFixture();

    const response = await profileRequest(fixture.token)
      .expect(200)
      .expect('Cache-Control', 'no-store');

    expect(response.body.user.id).toBe(fixture.user.id);

    expect(response.body.user.email).toBe(fixture.user.email);

    expect(response.body.session.id).toBe(fixture.session.id);

    expect(response.body.session.deviceId).toBe(fixture.device.id);
  });

  it('does not expose credentials or token hashes', async () => {
    const fixture = await createFixture();

    const response = await profileRequest(fixture.token).expect(200);

    expect(Object.keys(response.body.user).sort()).toEqual([
      'createdAt',
      'displayName',
      'email',
      'emailVerified',
      'id',
    ]);

    expect(Object.keys(response.body.session).sort()).toEqual([
      'absoluteExpiresAt',
      'authenticatedAt',
      'deviceId',
      'expiresAt',
      'id',
      'lastActivityAt',
    ]);
  });

  it('rejects access after session revocation', async () => {
    const fixture = await createFixture();

    await profileRequest(fixture.token).expect(200);

    await revocation.revokeSession({
      userId: fixture.user.id,

      sessionId: fixture.session.id,
    });

    await profileRequest(fixture.token).expect(401);
  });

  it('rejects access after account suspension', async () => {
    const fixture = await createFixture();

    await prisma.user.update({
      where: {
        id: fixture.user.id,
      },

      data: {
        status: UserStatus.SUSPENDED,
      },
    });

    await profileRequest(fixture.token).expect(401);
  });

  it('rejects access after device revocation', async () => {
    const fixture = await createFixture();

    await revocation.revokeDevice({
      userId: fixture.user.id,

      deviceId: fixture.device.id,
    });

    await profileRequest(fixture.token).expect(401);
  });

  it('rejects a token associated with another user session', async () => {
    const first = await createFixture();

    const second = await createFixture();

    const issued = await accessTokens.issue({
      userId: first.user.id,

      sessionId: second.session.id,
    });

    await profileRequest(issued.accessToken).expect(401);
  });
});
