import 'reflect-metadata';

import { randomUUID } from 'node:crypto';

import { setTimeout } from 'node:timers/promises';

import { Test } from '@nestjs/testing';

import type { TestingModule } from '@nestjs/testing';

import { ConfigModule } from '@nestjs/config';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { RedisService } from '../src/modules/redis/redis.service.js';

import { RateLimitModule } from '../src/modules/rate-limit/rate-limit.module.js';

import { RateLimitService } from '../src/modules/rate-limit/services/rate-limit.service.js';

describe('Redis rate limiter integration', () => {
  let module: TestingModule;

  let service: RateLimitService;

  let redis: RedisService;

  const policy = {
    name: 'integration-registration',

    limit: 5,

    windowMs: 5000,
  };

  beforeAll(async () => {
    const redisUrl = new URL(process.env.REDIS_URL ?? '');

    if (
      !['localhost', '127.0.0.1'].includes(redisUrl.hostname) ||
      redisUrl.pathname !== '/1'
    ) {
      throw new Error('Integration tests require local Redis database 1');
    }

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

    service = module.get(RateLimitService);

    redis = module.get(RedisService);

    expect(await redis.ping()).toBe(true);
  });

  afterAll(async () => {
    await module?.close();
  });

  it('allows five requests and rejects the sixth', async () => {
    const identifier = randomUUID();

    for (let index = 0; index < 5; index++) {
      const result = await service.consume(
        policy,

        identifier,
      );

      expect(result.allowed).toBe(true);
    }

    const blocked = await service.consume(
      policy,

      identifier,
    );

    expect(blocked.allowed).toBe(false);

    expect(blocked.remaining).toBe(0);
  });

  it('isolates different identifiers', async () => {
    const first = randomUUID();

    const second = randomUUID();

    await service.consume(
      policy,

      first,
    );

    const result = await service.consume(
      policy,

      second,
    );

    expect(result.remaining).toBe(4);
  });

  it('enforces limits under concurrent requests', async () => {
    const identifier = randomUUID();

    const results = await Promise.all(
      Array.from(
        { length: 20 },

        () =>
          service.consume(
            policy,

            identifier,
          ),
      ),
    );

    expect(results.filter((result) => result.allowed)).toHaveLength(5);

    expect(results.filter((result) => !result.allowed)).toHaveLength(15);
  });

  it('resets the counter after expiration', async () => {
    const identifier = randomUUID();

    const shortPolicy = {
      name: 'integration-expiration',

      limit: 1,

      windowMs: 200,
    };

    const first = await service.consume(
      shortPolicy,

      identifier,
    );

    const second = await service.consume(
      shortPolicy,

      identifier,
    );

    expect(first.allowed).toBe(true);

    expect(second.allowed).toBe(false);

    await setTimeout(300);

    const third = await service.consume(
      shortPolicy,

      identifier,
    );

    expect(third.allowed).toBe(true);
  });
});
