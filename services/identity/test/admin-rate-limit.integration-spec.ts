import { randomUUID } from 'node:crypto';

import { ConfigModule } from '@nestjs/config';

import { Test, type TestingModule } from '@nestjs/testing';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { RateLimitModule } from '../src/modules/rate-limit/rate-limit.module.js';

import { RateLimitService } from '../src/modules/rate-limit/services/rate-limit.service.js';

import { ADMIN_RATE_LIMIT_POLICY } from '../src/modules/authorization/constants/admin-rate-limit.constants.js';

describe('Administrative rate limiting Redis integration', () => {
  let module: TestingModule;

  let rateLimiter: RateLimitService;

  function createIdentifier(): string {
    return `admin-user:${randomUUID()}`;
  }

  function assertTestEnvironment(): void {
    if (process.env.NODE_ENV !== 'test') {
      throw new Error('NODE_ENV must be test');
    }

    const redisUrl = process.env.REDIS_URL;

    if (!redisUrl) {
      throw new Error('Test Redis URL required');
    }

    const url = new URL(redisUrl);

    if (
      url.protocol !== 'redis:' ||
      !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
      url.pathname !== '/1'
    ) {
      throw new Error('Unsafe Redis test configuration');
    }
  }

  beforeAll(async () => {
    assertTestEnvironment();

    module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,

          ignoreEnvFile: true,
        }),

        RateLimitModule,
      ],
    }).compile();

    await module.init();

    rateLimiter = module.get(RateLimitService);
  });

  afterAll(async () => {
    await module?.close();
  });

  it('allows the configured assignment quota', async () => {
    const identifier = createIdentifier();

    const policy = ADMIN_RATE_LIMIT_POLICY.ROLE_ASSIGN;

    for (let index = 0; index < policy.limit; index++) {
      const result = await rateLimiter.consume(policy, identifier);

      expect(result.allowed).toBe(true);

      expect(result.remaining).toBe(policy.limit - index - 1);
    }
  });

  it('rejects requests after quota exhaustion', async () => {
    const identifier = createIdentifier();

    const policy = ADMIN_RATE_LIMIT_POLICY.ROLE_ASSIGN;

    for (let index = 0; index < policy.limit; index++) {
      await rateLimiter.consume(policy, identifier);
    }

    const result = await rateLimiter.consume(policy, identifier);

    expect(result.allowed).toBe(false);

    expect(result.remaining).toBe(0);

    expect(result.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('isolates different administrators', async () => {
    const first = createIdentifier();

    const second = createIdentifier();

    const policy = ADMIN_RATE_LIMIT_POLICY.ROLE_ASSIGN;

    for (let index = 0; index < policy.limit; index++) {
      await rateLimiter.consume(policy, first);
    }

    expect((await rateLimiter.consume(policy, first)).allowed).toBe(false);

    expect((await rateLimiter.consume(policy, second)).allowed).toBe(true);
  });

  it('isolates read and mutation policies', async () => {
    const identifier = createIdentifier();

    const assignPolicy = ADMIN_RATE_LIMIT_POLICY.ROLE_ASSIGN;

    for (let index = 0; index < assignPolicy.limit; index++) {
      await rateLimiter.consume(assignPolicy, identifier);
    }

    const readResult = await rateLimiter.consume(
      ADMIN_RATE_LIMIT_POLICY.ROLE_READ,

      identifier,
    );

    expect(readResult.allowed).toBe(true);

    expect(readResult.remaining).toBe(59);
  });

  it('isolates assignment and revocation policies', async () => {
    const identifier = createIdentifier();

    const assignPolicy = ADMIN_RATE_LIMIT_POLICY.ROLE_ASSIGN;

    for (let index = 0; index < assignPolicy.limit; index++) {
      await rateLimiter.consume(assignPolicy, identifier);
    }

    const revokeResult = await rateLimiter.consume(
      ADMIN_RATE_LIMIT_POLICY.ROLE_REVOKE,

      identifier,
    );

    expect(revokeResult.allowed).toBe(true);

    expect(revokeResult.remaining).toBe(9);
  });

  it('enforces limits atomically under concurrent requests', async () => {
    const identifier = createIdentifier();

    const policy = ADMIN_RATE_LIMIT_POLICY.ROLE_ASSIGN;

    const results = await Promise.all(
      Array.from(
        { length: 25 },

        () => rateLimiter.consume(policy, identifier),
      ),
    );

    expect(results.filter((result) => result.allowed)).toHaveLength(10);

    expect(results.filter((result) => !result.allowed)).toHaveLength(15);
  });

  it('restores quota after the fixed window expires', async () => {
    const identifier = createIdentifier();

    const policy = {
      name: 'admin-test-short-window',

      limit: 1,

      windowMs: 1000,
    };

    const first = await rateLimiter.consume(policy, identifier);

    expect(first.allowed).toBe(true);

    const second = await rateLimiter.consume(policy, identifier);

    expect(second.allowed).toBe(false);

    await new Promise<void>((resolve) => setTimeout(resolve, 1200));

    const third = await rateLimiter.consume(policy, identifier);

    expect(third.allowed).toBe(true);

    expect(third.remaining).toBe(0);
  });
});
