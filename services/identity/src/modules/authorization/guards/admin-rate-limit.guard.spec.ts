import {
  type ExecutionContext,
  HttpException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import { Reflector } from '@nestjs/core';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { RateLimitService } from '../../rate-limit/services/rate-limit.service.js';

import {
  ADMIN_RATE_LIMIT_METADATA,
  ADMIN_RATE_LIMIT_POLICY,
} from '../constants/admin-rate-limit.constants.js';

import { AdminRateLimitGuard } from './admin-rate-limit.guard.js';

describe('AdminRateLimitGuard', () => {
  const userId = '11111111-1111-4111-8111-111111111111';

  const sessionId = '22222222-2222-4222-8222-222222222222';

  const policy = ADMIN_RATE_LIMIT_POLICY.ROLE_ASSIGN;

  const reflector = {
    getAllAndOverride: vi.fn(),
  };

  const rateLimiter = {
    consume: vi.fn(),
  };

  const response = {
    setHeader: vi.fn(),
  };

  const handler = vi.fn();

  class TestController {}

  const allowedResult = {
    allowed: true,

    limit: 10,

    remaining: 9,

    retryAfterSeconds: 0,

    resetAfterSeconds: 60,
  };

  let guard: AdminRateLimitGuard;

  function createContext(
    request: object = {
      user: {
        userId,
        sessionId,
      },
    },
  ): ExecutionContext {
    return {
      getHandler: () => handler,

      getClass: () => TestController,

      switchToHttp: () => ({
        getRequest: () => request,

        getResponse: () => response,
      }),
    } as unknown as ExecutionContext;
  }

  beforeEach(() => {
    vi.resetAllMocks();

    reflector.getAllAndOverride.mockReturnValue(policy);

    rateLimiter.consume.mockResolvedValue(allowedResult);

    guard = new AdminRateLimitGuard(
      reflector as unknown as Reflector,

      rateLimiter as unknown as RateLimitService,
    );
  });

  it('allows requests within the limit', async () => {
    await expect(guard.canActivate(createContext())).resolves.toBe(true);
  });

  it('resolves handler and controller metadata', async () => {
    await guard.canActivate(createContext());

    expect(reflector.getAllAndOverride).toHaveBeenCalledWith(
      ADMIN_RATE_LIMIT_METADATA,

      [handler, TestController],
    );
  });

  it('uses the authenticated user identifier', async () => {
    await guard.canActivate(createContext());

    expect(rateLimiter.consume).toHaveBeenCalledExactlyOnceWith(
      policy,

      `admin-user:${userId}`,
    );
  });

  it('shares limits across sessions and IP addresses', async () => {
    await guard.canActivate(
      createContext({
        user: {
          userId,
          sessionId: 'session-one',
        },

        ip: '127.0.0.1',
      }),
    );

    await guard.canActivate(
      createContext({
        user: {
          userId,
          sessionId: 'session-two',
        },

        ip: '127.0.0.2',
      }),
    );

    expect(rateLimiter.consume.mock.calls[0]).toEqual(
      rateLimiter.consume.mock.calls[1],
    );
  });

  it('isolates different administrators', async () => {
    await guard.canActivate(createContext());

    await guard.canActivate(
      createContext({
        user: {
          userId: '33333333-3333-4333-8333-333333333333',
        },
      }),
    );

    expect(rateLimiter.consume.mock.calls[0][1]).not.toBe(
      rateLimiter.consume.mock.calls[1][1],
    );
  });

  it('rejects missing rate-limit metadata', async () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);

    await expect(guard.canActivate(createContext())).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );

    expect(rateLimiter.consume).not.toHaveBeenCalled();
  });

  it('rejects unauthenticated requests', async () => {
    await expect(guard.canActivate(createContext({}))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    expect(rateLimiter.consume).not.toHaveBeenCalled();
  });

  it('rejects missing user identifiers', async () => {
    await expect(
      guard.canActivate(
        createContext({
          user: {},
        }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('sets rate-limit response headers', async () => {
    await guard.canActivate(createContext());

    expect(response.setHeader).toHaveBeenCalledWith('X-RateLimit-Limit', 10);

    expect(response.setHeader).toHaveBeenCalledWith('X-RateLimit-Remaining', 9);

    expect(response.setHeader).toHaveBeenCalledWith(
      'X-RateLimit-Reset-After',
      60,
    );
  });

  it('prevents response caching', async () => {
    await guard.canActivate(createContext());

    expect(response.setHeader).toHaveBeenCalledWith(
      'Cache-Control',
      'no-store',
    );
  });

  it('returns HTTP 429 when exhausted', async () => {
    rateLimiter.consume.mockResolvedValue({
      ...allowedResult,

      allowed: false,

      remaining: 0,

      retryAfterSeconds: 30,
    });

    await expect(guard.canActivate(createContext())).rejects.toMatchObject({
      status: 429,
    });

    expect(response.setHeader).toHaveBeenCalledWith('Retry-After', 30);
  });

  it('sets a minimum retry delay', async () => {
    rateLimiter.consume.mockResolvedValue({
      ...allowedResult,

      allowed: false,

      remaining: 0,

      retryAfterSeconds: 0,
    });

    await expect(guard.canActivate(createContext())).rejects.toBeInstanceOf(
      HttpException,
    );

    expect(response.setHeader).toHaveBeenCalledWith('Retry-After', 1);
  });

  it('fails closed when Redis is unavailable', async () => {
    rateLimiter.consume.mockRejectedValue(new Error('Redis unavailable'));

    await expect(guard.canActivate(createContext())).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('sanitizes infrastructure errors', async () => {
    rateLimiter.consume.mockRejectedValue(
      new Error('Sensitive Redis connection details'),
    );

    await expect(guard.canActivate(createContext())).rejects.toThrow(
      'Administrative rate limiting temporarily unavailable',
    );
  });

  it.each([
    ADMIN_RATE_LIMIT_POLICY.ROLE_READ,
    ADMIN_RATE_LIMIT_POLICY.ROLE_ASSIGN,
    ADMIN_RATE_LIMIT_POLICY.ROLE_REVOKE,
    ADMIN_RATE_LIMIT_POLICY.AUDIT_READ,
  ])('uses the configured policy $name', async (configuredPolicy) => {
    reflector.getAllAndOverride.mockReturnValue(configuredPolicy);

    await guard.canActivate(createContext());

    expect(rateLimiter.consume).toHaveBeenCalledWith(
      configuredPolicy,

      `admin-user:${userId}`,
    );
  });
});
