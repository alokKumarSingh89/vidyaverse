import {
  type ExecutionContext,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';

import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  ACCESS_TOKEN_STRATEGY,
  BEARER_AUTHENTICATION_CHALLENGE,
  IS_PUBLIC_ROUTE,
} from '../constants/authentication.constants.js';

import { AccessTokenGuard } from './access-token.guard.js';

describe('AccessTokenGuard', () => {
  class TestController {
    handler(): void {}
  }

  function createContext() {
    const setHeader = vi.fn();

    const context = {
      getHandler: () => TestController.prototype.handler,

      getClass: () => TestController,

      switchToHttp: () => ({
        getResponse: () => ({
          setHeader,
        }),
      }),
    } as unknown as ExecutionContext;

    return {
      context,
      setHeader,
    };
  }

  function createGuard(metadataValue?: boolean) {
    const reflector = new Reflector();

    const metadata = vi
      .spyOn(reflector, 'getAllAndOverride')
      .mockReturnValue(metadataValue);

    const parentGuard = vi.spyOn(
      AuthGuard(ACCESS_TOKEN_STRATEGY).prototype,
      'canActivate',
    );

    return {
      guard: new AccessTokenGuard(reflector),
      metadata,
      parentGuard,
    };
  }

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('allows explicitly public routes', async () => {
    const { guard, parentGuard } = createGuard(true);

    const { context } = createContext();

    await expect(guard.canActivate(context)).resolves.toBe(true);

    expect(parentGuard).not.toHaveBeenCalled();
  });

  it('checks method metadata before class metadata', async () => {
    const { guard, metadata } = createGuard(true);

    const { context } = createContext();

    await guard.canActivate(context);

    expect(metadata).toHaveBeenCalledWith(IS_PUBLIC_ROUTE, [
      TestController.prototype.handler,
      TestController,
    ]);
  });

  it.each([undefined, false])(
    'delegates protected routes to Passport: %s',
    async (metadataValue) => {
      const { guard, parentGuard } = createGuard(metadataValue);

      parentGuard.mockResolvedValue(true);

      const { context } = createContext();

      await expect(guard.canActivate(context)).resolves.toBe(true);

      expect(parentGuard).toHaveBeenCalledTimes(1);
    },
  );

  it('adds a Bearer challenge for unauthorized requests', async () => {
    const { guard, parentGuard } = createGuard();

    parentGuard.mockRejectedValue(new UnauthorizedException());

    const { context, setHeader } = createContext();

    await expect(guard.canActivate(context)).rejects.toThrow(
      UnauthorizedException,
    );

    expect(setHeader).toHaveBeenCalledWith(
      'WWW-Authenticate',
      BEARER_AUTHENTICATION_CHALLENGE,
    );
  });

  it('does not add a Bearer challenge for dependency failures', async () => {
    const { guard, parentGuard } = createGuard();

    parentGuard.mockRejectedValue(new ServiceUnavailableException());

    const { context, setHeader } = createContext();

    await expect(guard.canActivate(context)).rejects.toThrow(
      ServiceUnavailableException,
    );

    expect(setHeader).not.toHaveBeenCalled();
  });

  it('does not add a challenge for authenticated requests', async () => {
    const { guard, parentGuard } = createGuard();

    parentGuard.mockResolvedValue(true);

    const { context, setHeader } = createContext();

    await expect(guard.canActivate(context)).resolves.toBe(true);

    expect(setHeader).not.toHaveBeenCalled();
  });
});
