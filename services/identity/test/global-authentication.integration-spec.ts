import { randomUUID } from 'node:crypto';

import { Controller, Get, type INestApplication } from '@nestjs/common';

import { ConfigModule } from '@nestjs/config';

import { Test } from '@nestjs/testing';

import request from 'supertest';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { ClientType, UserStatus } from '../src/generated/prisma/enums.js';

import { GlobalAuthenticationModule } from '../src/modules/authentication/global-authentication.module.js';

import { Public } from '../src/modules/authentication/decorators/public.decorator.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { ProfileModule } from '../src/modules/profile/profile.module.js';

import { SessionService } from '../src/modules/session/services/session.service.js';

import { SessionRevocationService } from '../src/modules/session/services/session-revocation.service.js';

import {
  SIGNING_KEY_PROVIDER,
  type SigningKeyProvider,
} from '../src/modules/token/providers/signing-key.provider.js';

import { AccessTokenService } from '../src/modules/token/services/access-token.service.js';

import { ACCESS_TOKEN_OPTIONS } from '../src/modules/token/types/access-token.types.js';

import { generateRsaKeyPair } from '../src/modules/token/utils/rsa-signature.util.js';

import {
  calculateKeyId,
  toVerificationKey,
} from '../src/modules/token/utils/signing-key.util.js';

import { RequestMethod } from '@nestjs/common';

@Controller('global-authentication-test')
class GlobalAuthenticationTestController {
  @Get('protected')
  protectedRoute() {
    return {
      protected: true,
    };
  }

  @Public()
  @Get('public')
  publicRoute() {
    return {
      public: true,
    };
  }
}

describe('Global authentication integration', () => {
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
        'Global authentication tests require the isolated test environment',
      );
    }

    const pair = generateRsaKeyPair();

    const signingKey = {
      ...pair,

      algorithm: 'RS256' as const,

      keyId: calculateKeyId(pair.publicKey),
    };

    const verificationKey = toVerificationKey(signingKey);

    const provider: SigningKeyProvider = {
      getActiveSigningKey: () => signingKey,

      getVerificationKey: (keyId) =>
        keyId === signingKey.keyId ? verificationKey : null,

      listVerificationKeys: () => [verificationKey],
    };

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,

          ignoreEnvFile: true,
        }),

        GlobalAuthenticationModule,

        ProfileModule,
      ],

      controllers: [GlobalAuthenticationTestController],
    })
      .overrideProvider(SIGNING_KEY_PROVIDER)
      .useValue(provider)
      .overrideProvider(ACCESS_TOKEN_OPTIONS)
      .useValue({
        issuer: 'urn:vidyaverse:identity:test',

        audience: 'vidyaverse-api',
      })
      .compile();

    app = moduleRef.createNestApplication();

    app.setGlobalPrefix('api/v1', {
      exclude: [
        {
          path: '.well-known/jwks.json',

          method: RequestMethod.GET,
        },
      ],
    });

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
        email: `profile-${randomUUID()}@example.test`,

        displayName: 'Profile Test Learner',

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

    if (token) {
      httpRequest.set('Authorization', `Bearer ${token}`);
    }

    return httpRequest;
  }

  it('protects routes globally without explicit UseGuards', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/global-authentication-test/protected')
      .expect(401);
  });

  it('allows explicitly public routes', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/global-authentication-test/public')
      .expect(200)
      .expect({
        public: true,
      });
  });

  it('returns a Bearer challenge for missing credentials', async () => {
    await profileRequest()
      .expect(401)
      .expect('WWW-Authenticate', 'Bearer realm="vidyaverse"');
  });

  it('rejects malformed credentials', async () => {
    await profileRequest('invalid-token').expect(401);
  });

  it('returns the authenticated user profile', async () => {
    const fixture = await createFixture();

    const response = await profileRequest(fixture.token)
      .expect(200)
      .expect('Cache-Control', 'no-store');

    expect(response.body.user).toEqual({
      id: fixture.user.id,

      email: fixture.user.email,

      displayName: fixture.user.displayName,

      emailVerified: true,

      createdAt: fixture.user.createdAt.toISOString(),
    });
  });

  it('returns the authenticated session', async () => {
    const fixture = await createFixture();

    const response = await profileRequest(fixture.token).expect(200);

    expect(response.body.session).toEqual({
      id: fixture.session.id,

      deviceId: fixture.device.id,

      authenticatedAt: fixture.session.authenticatedAt.toISOString(),

      lastActivityAt: fixture.session.lastActivityAt.toISOString(),

      expiresAt: fixture.session.expiresAt.toISOString(),

      absoluteExpiresAt: fixture.session.absoluteExpiresAt.toISOString(),
    });
  });

  it('returns only allowlisted response fields', async () => {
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

  it('rejects revoked sessions', async () => {
    const fixture = await createFixture();

    await revocation.revokeSession({
      userId: fixture.user.id,

      sessionId: fixture.session.id,
    });

    await profileRequest(fixture.token).expect(401);
  });

  it('rejects suspended users', async () => {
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

  it('rejects revoked devices', async () => {
    const fixture = await createFixture();

    await revocation.revokeDevice({
      userId: fixture.user.id,

      deviceId: fixture.device.id,
    });

    await profileRequest(fixture.token).expect(401);
  });

  it('allows authenticated globally protected routes', async () => {
    const fixture = await createFixture();

    await request(app.getHttpServer())
      .get('/api/v1/global-authentication-test/protected')
      .set('Authorization', `Bearer ${fixture.token}`)
      .expect(200)
      .expect({
        protected: true,
      });
  });

  it('publishes JWKS without authentication', async () => {
    const response = await request(app.getHttpServer())
      .get('/.well-known/jwks.json')
      .expect(200);

    expect(response.body.keys).toHaveLength(1);

    expect(response.body.keys[0]).not.toHaveProperty('d');
  });

  it('does not expose JWKS under the API prefix', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/.well-known/jwks.json')
      .expect(404);
  });
});
