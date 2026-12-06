import type { ExecutionContext } from '@nestjs/common';

import { Reflector } from '@nestjs/core';

import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host.js';

import { AuthGuard } from '@nestjs/passport';

import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  ACCESS_TOKEN_STRATEGY,
  IS_PUBLIC_ROUTE,
} from '../constants/authentication.constants.js';

import { AccessTokenGuard } from './access-token.guard.js';

describe('AccessTokenGuard', () => {
  class TestController {
    handler(): void {}
  }

  function createContext(): ExecutionContext {
    const context = new ExecutionContextHost(
      [],
      TestController,
      TestController.prototype.handler,
    );

    context.setType('http');

    return context;
  }

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('allows explicitly public routes', () => {
    const reflector = new Reflector();

    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true);

    const parentGuard = vi.spyOn(
      AuthGuard(ACCESS_TOKEN_STRATEGY).prototype,
      'canActivate',
    );

    const guard = new AccessTokenGuard(reflector);

    expect(guard.canActivate(createContext())).toBe(true);

    expect(parentGuard).not.toHaveBeenCalled();
  });

  it('checks method metadata before class metadata', () => {
    const reflector = new Reflector();

    const metadata = vi
      .spyOn(reflector, 'getAllAndOverride')
      .mockReturnValue(true);

    const guard = new AccessTokenGuard(reflector);

    guard.canActivate(createContext());

    expect(metadata).toHaveBeenCalledWith(IS_PUBLIC_ROUTE, [
      TestController.prototype.handler,
      TestController,
    ]);
  });

  it.each([undefined, false])(
    'delegates protected routes to Passport: %s',
    async (metadataValue) => {
      const reflector = new Reflector();

      vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(metadataValue);

      const parentGuard = vi
        .spyOn(AuthGuard(ACCESS_TOKEN_STRATEGY).prototype, 'canActivate')
        .mockResolvedValue(true);

      const guard = new AccessTokenGuard(reflector);

      await expect(guard.canActivate(createContext())).resolves.toBe(true);

      expect(parentGuard).toHaveBeenCalledTimes(1);
    },
  );
});
