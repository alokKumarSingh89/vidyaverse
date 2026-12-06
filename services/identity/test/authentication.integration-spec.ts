import { randomUUID } from 'node:crypto';

import {
  Controller,
  Get,
  type INestApplication,
  UseGuards,
} from '@nestjs/common';

import { ConfigModule } from '@nestjs/config';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';

import request from 'supertest';

import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { ClientType, UserStatus } from '../src/generated/prisma/enums.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { ACCESS_TOKEN_STRATEGY } from '../src/modules/authentication/constants/authentication.constants.js';

import { CurrentUser } from '../src/modules/authentication/decorators/current-user.decorator.js';

import { Public } from '../src/modules/authentication/decorators/public.decorator.js';

import { AccessTokenGuard } from '../src/modules/authentication/guards/access-token.guard.js';

import { AuthenticationService } from '../src/modules/authentication/services/authentication.service.js';

import { AccessTokenStrategy } from '../src/modules/authentication/strategies/access-token.strategy.js';

import { SessionModule } from '../src/modules/session/session.module.js';

import { SessionService } from '../src/modules/session/services/session.service.js';

import { SessionRevocationService } from '../src/modules/session/services/session-revocation.service.js';

import {
  SIGNING_KEY_PROVIDER,
  type SigningKeyProvider,
} from '../src/modules/token/providers/signing-key.provider.js';

import { AccessTokenService } from '../src/modules/token/services/access-token.service.js';

import {
  ACCESS_TOKEN_OPTIONS,
  type AuthenticatedPrincipal,
} from '../src/modules/token/types/access-token.types.js';

import { generateRsaKeyPair } from '../src/modules/token/utils/rsa-signature.util.js';

import {
  calculateKeyId,
  toVerificationKey,
} from '../src/modules/token/utils/signing-key.util.js';

@Controller('authentication-test')
@UseGuards(AccessTokenGuard)
class AuthenticationTestController {
  @Get('protected')
  protectedRoute(
    @CurrentUser()
    principal: AuthenticatedPrincipal,
  ) {
    return {
      userId: principal.userId,
      sessionId: principal.sessionId,
    };
  }

  @Public()
  @Get('public')
  publicRoute() {
    return {
      public: true,
    };
  }

  @Public()
  @Get('principal-required')
  principalRequired(
    @CurrentUser()
    principal: AuthenticatedPrincipal,
  ) {
    return principal;
  }
}

describe('Authentication HTTP integration', () => {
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
        'Authentication integration tests require the isolated test environment',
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

        PassportModule.register({
          defaultStrategy: ACCESS_TOKEN_STRATEGY,
          session: false,
        }),

        SessionModule,
      ],

      controllers: [AuthenticationTestController],

      providers: [
        AuthenticationService,
        AccessTokenStrategy,
        AccessTokenGuard,
        AccessTokenService,

        {
          provide: SIGNING_KEY_PROVIDER,
          useValue: provider,
        },

        {
          provide: ACCESS_TOKEN_OPTIONS,
          useValue: {
            issuer: 'urn:vidyaverse:identity:test',
            audience: 'vidyaverse-api',
          },
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication();

    await app.init();

    prisma = app.get(PrismaService);

    sessions = app.get(SessionService);

    revocation = app.get(SessionRevocationService);

    accessTokens = app.get(AccessTokenService);
  });

  afterEach(async () => {
    vi.restoreAllMocks();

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
        email: `authentication-${randomUUID()}@example.test`,

        displayName: 'Authentication test learner',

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

    const result = await accessTokens.issue({
      userId: user.id,
      sessionId: session.id,
    });

    return {
      user,
      device,
      session,
      token: result.accessToken,
    };
  }

  function protectedRequest(token?: string) {
    const httpRequest = request(app.getHttpServer()).get(
      '/authentication-test/protected',
    );

    if (token !== undefined) {
      httpRequest.set('Authorization', `Bearer ${token}`);
    }

    return httpRequest;
  }

  it('allows explicitly public routes without authentication', async () => {
    await request(app.getHttpServer())
      .get('/authentication-test/public')
      .expect(200)
      .expect({
        public: true,
      });
  });

  it('rejects protected routes without credentials', async () => {
    await protectedRequest().expect(401);
  });

  it('rejects malformed access tokens', async () => {
    await protectedRequest('invalid-token').expect(401);
  });

  it('rejects unsupported authentication schemes', async () => {
    await request(app.getHttpServer())
      .get('/authentication-test/protected')
      .set('Authorization', 'Basic credentials')
      .expect(401);
  });

  it('authenticates a valid token with an active session', async () => {
    const fixture = await createFixture();

    await protectedRequest(fixture.token).expect(200).expect({
      userId: fixture.user.id,
      sessionId: fixture.session.id,
    });
  });

  it('rejects a tampered token', async () => {
    const fixture = await createFixture();

    const segments = fixture.token.split('.');

    const payload = JSON.parse(
      Buffer.from(segments[1]!, 'base64url').toString('utf8'),
    );

    segments[1] = Buffer.from(
      JSON.stringify({
        ...payload,
        sub: randomUUID(),
      }),
    ).toString('base64url');

    await protectedRequest(segments.join('.')).expect(401);
  });

  it('rejects a token associated with a revoked session', async () => {
    const fixture = await createFixture();

    await revocation.revokeSession({
      userId: fixture.user.id,
      sessionId: fixture.session.id,
    });

    await protectedRequest(fixture.token).expect(401);
  });

  it('rejects a token after logout from all devices', async () => {
    const fixture = await createFixture();

    await revocation.revokeAllSessions(fixture.user.id);

    await protectedRequest(fixture.token).expect(401);
  });

  it('rejects a token associated with a revoked device', async () => {
    const fixture = await createFixture();

    await revocation.revokeDevice({
      userId: fixture.user.id,
      deviceId: fixture.device.id,
    });

    await protectedRequest(fixture.token).expect(401);
  });

  it('rejects a suspended user', async () => {
    const fixture = await createFixture();

    await prisma.user.update({
      where: {
        id: fixture.user.id,
      },
      data: {
        status: UserStatus.SUSPENDED,
      },
    });

    await protectedRequest(fixture.token).expect(401);
  });

  it('rejects an unverified user', async () => {
    const fixture = await createFixture();

    await prisma.user.update({
      where: {
        id: fixture.user.id,
      },
      data: {
        emailVerifiedAt: null,
      },
    });

    await protectedRequest(fixture.token).expect(401);
  });

  it('rejects an expired session even before maintenance runs', async () => {
    const fixture = await createFixture();

    await prisma.$executeRaw`
      UPDATE sessions
      SET
        authenticated_at =
          statement_timestamp()
          - INTERVAL '10 days',

        last_activity_at =
          statement_timestamp()
          - INTERVAL '8 days',

        expires_at =
          statement_timestamp()
          - INTERVAL '1 day'

      WHERE id =
        ${fixture.session.id}::uuid
    `;

    await protectedRequest(fixture.token).expect(401);
  });

  it('rejects a token containing a nonexistent session', async () => {
    const fixture = await createFixture();

    const result = await accessTokens.issue({
      userId: fixture.user.id,
      sessionId: randomUUID(),
    });

    await protectedRequest(result.accessToken).expect(401);
  });

  it('rejects a session belonging to another user', async () => {
    const first = await createFixture();

    const second = await createFixture();

    const result = await accessTokens.issue({
      userId: first.user.id,
      sessionId: second.session.id,
    });

    await protectedRequest(result.accessToken).expect(401);
  });

  it('does not validate the session for invalid credentials', async () => {
    const spy = vi.spyOn(sessions, 'requireActiveSession');

    const response = await protectedRequest('header.payload.signature').expect(
      401,
    );

    expect(response.body.message).toBe('Invalid or expired access token');

    expect(spy).not.toHaveBeenCalled();
  });

  it('returns 503 when session validation is unavailable', async () => {
    const fixture = await createFixture();

    vi.spyOn(sessions, 'requireActiveSession').mockRejectedValueOnce(
      new Error('Database unavailable'),
    );

    const response = await protectedRequest(fixture.token).expect(503);

    expect(response.body.message).toBe(
      'Authentication temporarily unavailable',
    );
  });

  it('does not renew session expiration on ordinary authenticated requests', async () => {
    const fixture = await createFixture();

    await protectedRequest(fixture.token).expect(200);

    const session = await prisma.session.findUniqueOrThrow({
      where: {
        id: fixture.session.id,
      },
    });

    expect(session.expiresAt).toEqual(fixture.session.expiresAt);

    expect(session.lastActivityAt).toEqual(fixture.session.lastActivityAt);
  });

  it('rejects current-user access when no principal exists', async () => {
    await request(app.getHttpServer())
      .get('/authentication-test/principal-required')
      .expect(401);
  });
});
