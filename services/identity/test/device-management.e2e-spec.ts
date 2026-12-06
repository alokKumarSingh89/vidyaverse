import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';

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

import {
  ClientType,
  SessionStatus,
  UserStatus,
} from '../src/generated/prisma/enums.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { SessionService } from '../src/modules/session/services/session.service.js';

import { AccessTokenService } from '../src/modules/token/services/access-token.service.js';

import { RefreshTokenIssuanceService } from '../src/modules/refresh-token/services/refresh-token-issuance.service.js';

import { RateLimitService } from '../src/modules/rate-limit/services/rate-limit.service.js';

const BASE_URL = '/api/v1';

describe('Device management HTTP lifecycle', () => {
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
      throw new Error('Device management requires an isolated test database');
    }

    const { AppModule } = await import('../src/app.module.js');

    const { configureApplication } =
      await import('../src/config/app.configuration.js');

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(RateLimitService)
      .useValue({
        consume: vi.fn(async (policy: { limit: number }) => ({
          allowed: true,

          limit: policy.limit,

          remaining: policy.limit - 1,

          retryAfterSeconds: 0,

          resetAfterSeconds: 60,
        })),
      })
      .compile();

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
        email: `device-${randomUUID()}@example.test`,

        displayName: 'Device Test User',

        status: UserStatus.ACTIVE,

        emailVerifiedAt: new Date(),
      },
    });

    createdUserIds.push(user.id);

    return user;
  }

  async function createSession(
    userId: string,

    clientId: string = randomUUID(),

    clientType: ClientType = ClientType.WEB,
  ) {
    const { session, device } = await sessions.createSession({
      userId,

      clientId,

      clientType,

      displayName: 'Test Device',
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

      clientId,

      accessToken: access.accessToken,

      refreshToken: refresh.refreshToken,
    };
  }

  function authorization(token: string) {
    return `Bearer ${token}`;
  }

  function listDevices(
    token: string,

    query = '',
  ) {
    return request(app.getHttpServer()).get(`${BASE_URL}/devices${query}`).set(
      'Authorization',

      authorization(token),
    );
  }

  function revokeDevice(
    token: string,

    deviceId: string,
  ) {
    return request(app.getHttpServer())
      .delete(`${BASE_URL}/devices/${deviceId}`)
      .set(
        'Authorization',

        authorization(token),
      );
  }

  function profile(token: string) {
    return request(app.getHttpServer()).get(`${BASE_URL}/users/me`).set(
      'Authorization',

      authorization(token),
    );
  }

  function refresh(refreshToken: string) {
    return request(app.getHttpServer()).post(`${BASE_URL}/auth/refresh`).send({
      refreshToken,
    });
  }

  it('rejects unauthenticated device listing', async () => {
    await request(app.getHttpServer()).get(`${BASE_URL}/devices`).expect(401);
  });

  it('rejects unauthenticated device revocation', async () => {
    await request(app.getHttpServer())
      .delete(`${BASE_URL}/devices/${randomUUID()}`)
      .expect(401);
  });

  it('lists registered devices', async () => {
    const user = await createUser();

    const current = await createSession(user.id);

    const other = await createSession(
      user.id,

      randomUUID(),

      ClientType.ANDROID,
    );

    const response = await listDevices(current.accessToken)
      .expect(200)
      .expect('Cache-Control', 'no-store');

    expect(response.body.items).toHaveLength(2);

    expect(response.body.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: current.device.id,

          current: true,

          clientType: ClientType.WEB,

          activeSessionCount: 1,
        }),

        expect.objectContaining({
          id: other.device.id,

          current: false,

          clientType: ClientType.ANDROID,

          activeSessionCount: 1,
        }),
      ]),
    );
  });

  it('counts multiple sessions on the same device', async () => {
    const user = await createUser();

    const first = await createSession(user.id);

    await createSession(
      user.id,

      first.clientId,
    );

    const response = await listDevices(first.accessToken).expect(200);

    expect(response.body.items).toHaveLength(1);

    expect(response.body.items[0].activeSessionCount).toBe(2);
  });

  it('does not expose another user devices', async () => {
    const firstUser = await createUser();

    const secondUser = await createUser();

    const first = await createSession(firstUser.id);

    const second = await createSession(secondUser.id);

    const response = await listDevices(first.accessToken).expect(200);

    expect(response.body.items).toHaveLength(1);

    expect(JSON.stringify(response.body)).not.toContain(second.device.id);
  });

  it('does not expose client identifiers or credentials', async () => {
    const user = await createUser();

    const current = await createSession(user.id);

    const response = await listDevices(current.accessToken).expect(200);

    expect(Object.keys(response.body.items[0]).sort()).toEqual(
      [
        'id',

        'clientType',

        'displayName',

        'current',

        'revoked',

        'revokedAt',

        'activeSessionCount',
      ].sort(),
    );
  });

  it('supports device pagination', async () => {
    const user = await createUser();

    const current = await createSession(user.id);

    await createSession(user.id);

    await createSession(user.id);

    const response = await listDevices(
      current.accessToken,

      '?limit=2&offset=0',
    ).expect(200);

    expect(response.body.items).toHaveLength(2);

    expect(response.body.hasMore).toBe(true);
  });

  it.each([
    '?limit=101',

    '?limit=0',

    '?limit=1e2',

    '?offset=-1',

    '?includeRevoked=yes',

    '?userId=another-user',
  ])('rejects invalid query %s', async (query) => {
    const user = await createUser();

    const current = await createSession(user.id);

    await listDevices(
      current.accessToken,

      query,
    ).expect(400);
  });

  it('rejects invalid device identifiers', async () => {
    const user = await createUser();

    const current = await createSession(user.id);

    await revokeDevice(
      current.accessToken,

      'invalid-device-id',
    ).expect(400);
  });

  it('revokes a registered device', async () => {
    const user = await createUser();

    const current = await createSession(user.id);

    const target = await createSession(user.id);

    await revokeDevice(
      current.accessToken,

      target.device.id,
    )
      .expect(200)
      .expect('Cache-Control', 'no-store')
      .expect({
        success: true,
      });

    const device = await prisma.device.findUniqueOrThrow({
      where: {
        id: target.device.id,
      },
    });

    expect(device.revokedAt).not.toBeNull();
  });

  it('revokes every session belonging to the removed device', async () => {
    const user = await createUser();

    const current = await createSession(user.id);

    const first = await createSession(user.id);

    const second = await createSession(
      user.id,

      first.clientId,
    );

    await revokeDevice(
      current.accessToken,

      first.device.id,
    ).expect(200);

    const revoked = await prisma.session.findMany({
      where: {
        userId: user.id,

        deviceId: first.device.id,
      },
    });

    expect(revoked).toHaveLength(2);

    expect(
      revoked.every((session) => session.status === SessionStatus.REVOKED),
    ).toBe(true);

    await profile(first.accessToken).expect(401);

    await profile(second.accessToken).expect(401);

    await profile(current.accessToken).expect(200);
  });

  it('rejects refresh tokens belonging to a revoked device', async () => {
    const user = await createUser();

    const current = await createSession(user.id);

    const target = await createSession(user.id);

    await revokeDevice(
      current.accessToken,

      target.device.id,
    ).expect(200);

    await refresh(target.refreshToken).expect(401);
  });

  it('allows revocation of the current device', async () => {
    const user = await createUser();

    const current = await createSession(user.id);

    await revokeDevice(
      current.accessToken,

      current.device.id,
    ).expect(200);

    await profile(current.accessToken).expect(401);

    await refresh(current.refreshToken).expect(401);
  });

  it('prevents cross-user device revocation', async () => {
    const firstUser = await createUser();

    const secondUser = await createUser();

    const first = await createSession(firstUser.id);

    const second = await createSession(secondUser.id);

    await revokeDevice(
      first.accessToken,

      second.device.id,
    ).expect(200);

    const device = await prisma.device.findUniqueOrThrow({
      where: {
        id: second.device.id,
      },
    });

    expect(device.revokedAt).toBeNull();

    await profile(second.accessToken).expect(200);
  });

  it('handles unknown devices safely', async () => {
    const user = await createUser();

    const current = await createSession(user.id);

    await revokeDevice(
      current.accessToken,

      randomUUID(),
    )
      .expect(200)
      .expect({
        success: true,
      });

    await profile(current.accessToken).expect(200);
  });

  it('supports repeated device revocation', async () => {
    const user = await createUser();

    const current = await createSession(user.id);

    const target = await createSession(user.id);

    for (let index = 0; index < 2; index++) {
      await revokeDevice(
        current.accessToken,

        target.device.id,
      )
        .expect(200)
        .expect({
          success: true,
        });
    }
  });

  it('excludes revoked devices by default', async () => {
    const user = await createUser();

    const current = await createSession(user.id);

    const target = await createSession(user.id);

    await revokeDevice(
      current.accessToken,

      target.device.id,
    ).expect(200);

    const response = await listDevices(current.accessToken).expect(200);

    expect(response.body.items).toHaveLength(1);

    expect(response.body.items[0].id).toBe(current.device.id);
  });

  it('includes revoked devices when requested', async () => {
    const user = await createUser();

    const current = await createSession(user.id);

    const target = await createSession(user.id);

    await revokeDevice(
      current.accessToken,

      target.device.id,
    ).expect(200);

    const response = await listDevices(
      current.accessToken,

      '?includeRevoked=true',
    ).expect(200);

    expect(response.body.items).toHaveLength(2);

    expect(response.body.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: target.device.id,

          revoked: true,

          revokedAt: expect.any(String),

          activeSessionCount: 0,
        }),
      ]),
    );
  });

  it('prevents creating sessions with a revoked client identifier', async () => {
    const user = await createUser();

    const current = await createSession(user.id);

    const target = await createSession(user.id);

    await revokeDevice(
      current.accessToken,

      target.device.id,
    ).expect(200);

    await expect(
      sessions.createSession({
        userId: user.id,

        clientId: target.clientId,

        clientType: ClientType.WEB,

        displayName: 'Revoked Device',
      }),
    ).rejects.toThrow();

    expect(
      await prisma.session.count({
        where: {
          userId: user.id,

          deviceId: target.device.id,

          status: SessionStatus.ACTIVE,
        },
      }),
    ).toBe(0);
  });

  it('excludes logged-out sessions from active session counts', async () => {
    const user = await createUser();

    const first = await createSession(user.id);

    const second = await createSession(
      user.id,

      first.clientId,
    );

    await request(app.getHttpServer())
      .post(`${BASE_URL}/auth/logout`)
      .set(
        'Authorization',

        authorization(second.accessToken),
      )
      .expect(200);

    const response = await listDevices(first.accessToken).expect(200);

    expect(response.body.items).toHaveLength(1);

    expect(response.body.items[0].activeSessionCount).toBe(1);
  });
});
