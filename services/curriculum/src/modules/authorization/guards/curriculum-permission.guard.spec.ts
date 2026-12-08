import { randomUUID } from 'node:crypto';

import { ForbiddenException, UnauthorizedException, type ExecutionContext } from '@nestjs/common';

import type { Reflector } from '@nestjs/core';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CurriculumPermissionGuard } from './curriculum-permission.guard.js';

import { REQUIRED_PERMISSIONS_KEY } from '../decorators/require-permissions.decorator.js';

import { CURRICULUM_PERMISSION } from '../constants/curriculum-permission.constants.js';

import type { AuthenticatedRequest } from '../types/authenticated-principal.types.js';

describe('CurriculumPermissionGuard', () => {
  const reflector = {
    getAllAndMerge: vi.fn(),
  };

  const guard = new CurriculumPermissionGuard(reflector as unknown as Reflector);

  const principal = {
    userId: randomUUID(),
    sessionId: randomUUID(),
    permissions: [CURRICULUM_PERMISSION.READ, CURRICULUM_PERMISSION.UPDATE],
  };

  const handler = () => undefined;

  class TestController {}

  function createContext(request: AuthenticatedRequest): ExecutionContext {
    return {
      getHandler: () => handler,

      getClass: () => TestController,

      switchToHttp: () => ({
        getRequest: () => request,
      }),
    } as unknown as ExecutionContext;
  }

  beforeEach(() => {
    vi.resetAllMocks();

    reflector.getAllAndMerge.mockReturnValue([CURRICULUM_PERMISSION.READ]);
  });

  it('allows authorized requests', () => {
    expect(guard.canActivate(createContext({ principal }))).toBe(true);
  });

  it('rejects unauthenticated requests', () => {
    expect(() => guard.canActivate(createContext({}))).toThrow(UnauthorizedException);
  });

  it('rejects insufficient permissions', () => {
    reflector.getAllAndMerge.mockReturnValue([CURRICULUM_PERMISSION.PUBLISH]);

    expect(() => guard.canActivate(createContext({ principal }))).toThrow(ForbiddenException);
  });

  it('requires all configured permissions', () => {
    reflector.getAllAndMerge.mockReturnValue([
      CURRICULUM_PERMISSION.READ,
      CURRICULUM_PERMISSION.PUBLISH,
    ]);

    expect(() => guard.canActivate(createContext({ principal }))).toThrow(ForbiddenException);
  });

  it('allows multiple granted permissions', () => {
    reflector.getAllAndMerge.mockReturnValue([
      CURRICULUM_PERMISSION.READ,
      CURRICULUM_PERMISSION.UPDATE,
    ]);

    expect(guard.canActivate(createContext({ principal }))).toBe(true);
  });

  it('denies requests without permission metadata', () => {
    reflector.getAllAndMerge.mockReturnValue(undefined);

    expect(() => guard.canActivate(createContext({ principal }))).toThrow(ForbiddenException);
  });

  it('denies empty permission policies', () => {
    reflector.getAllAndMerge.mockReturnValue([]);

    expect(() => guard.canActivate(createContext({ principal }))).toThrow(ForbiddenException);
  });

  it('denies principals without permissions', () => {
    expect(() =>
      guard.canActivate(
        createContext({
          principal: {
            ...principal,
            permissions: [],
          },
        }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('combines controller and handler metadata', () => {
    guard.canActivate(createContext({ principal }));

    expect(reflector.getAllAndMerge).toHaveBeenCalledWith(REQUIRED_PERMISSIONS_KEY, [
      handler,
      TestController,
    ]);
  });

  it('does not allow wildcard privilege escalation', () => {
    reflector.getAllAndMerge.mockReturnValue([CURRICULUM_PERMISSION.PUBLISH]);

    expect(() =>
      guard.canActivate(
        createContext({
          principal: {
            ...principal,
            permissions: ['*'],
          },
        }),
      ),
    ).toThrow(ForbiddenException);
  });
});
