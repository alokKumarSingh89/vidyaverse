import 'reflect-metadata';

import {
  type ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { Reflector } from '@nestjs/core';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Public } from '../../authentication/decorators/public.decorator.js';

import { IDENTITY_ROLE } from '../constants/role.constants.js';

import { IDENTITY_PERMISSION } from '../constants/permission.constants.js';

import { Roles, AllRoles } from '../decorators/roles.decorator.js';

import {
  Permissions,
  AnyPermission,
} from '../decorators/permissions.decorator.js';

import type { AuthorizationService } from '../services/authorization.service.js';

import { AuthorizationGuard } from './authorization.guard.js';

class TestController {
  unrestricted(): void {}

  @Public()
  publicEndpoint(): void {}

  @Roles(IDENTITY_ROLE.ADMIN)
  adminOnly(): void {}

  @Roles(IDENTITY_ROLE.ADMIN, IDENTITY_ROLE.SUPER_ADMIN)
  anyAdmin(): void {}

  @AllRoles(IDENTITY_ROLE.ADMIN, IDENTITY_ROLE.SUPPORT_AGENT)
  multipleRoles(): void {}

  @Permissions(IDENTITY_PERMISSION.USER_READ)
  readUser(): void {}

  @Permissions(IDENTITY_PERMISSION.USER_READ, IDENTITY_PERMISSION.USER_LIST)
  allPermissions(): void {}

  @AnyPermission(IDENTITY_PERMISSION.USER_READ, IDENTITY_PERMISSION.USER_LIST)
  anyPermission(): void {}

  @Roles(IDENTITY_ROLE.ADMIN)
  @Permissions(IDENTITY_PERMISSION.USER_READ)
  combinedPolicy(): void {}

  @Public()
  @Roles(IDENTITY_ROLE.ADMIN)
  invalidPublicPolicy(): void {}
}

@Roles(IDENTITY_ROLE.ADMIN)
@Permissions(IDENTITY_PERMISSION.USER_READ)
class RestrictedController {
  defaultPolicy(): void {}

  @Roles(IDENTITY_ROLE.SUPPORT_AGENT)
  additionalRole(): void {}

  @Permissions(IDENTITY_PERMISSION.SESSION_READ)
  additionalPermission(): void {}

  @Public()
  invalidPublicEndpoint(): void {}
}

describe('AuthorizationGuard', () => {
  const userId = 'c0a80101-0000-4000-8000-000000000001';

  const authorization = {
    resolve: vi.fn(),
  };

  const reflector = new Reflector();

  let guard: AuthorizationGuard;

  function grant(
    roles: string[] = [],

    permissions: string[] = [],
  ): void {
    authorization.resolve.mockResolvedValue({
      userId,

      roles,

      permissions,
    });
  }

  function createContext(
    controller: typeof TestController | typeof RestrictedController,

    method: string,

    authenticated = true,
  ): ExecutionContext {
    const prototype = controller.prototype as unknown as Record<
      string,
      (...args: unknown[]) => unknown
    >;

    return {
      getHandler: () => prototype[method],

      getClass: () => controller,

      switchToHttp: () => ({
        getRequest: () => ({
          user: authenticated
            ? {
                userId,

                sessionId: 'session-001',

                tokenId: 'token-001',

                issuedAt: 100,

                expiresAt: 400,
              }
            : undefined,
        }),
      }),
    } as unknown as ExecutionContext;
  }

  beforeEach(() => {
    vi.resetAllMocks();

    guard = new AuthorizationGuard(
      reflector,

      authorization as unknown as AuthorizationService,
    );

    grant(
      [IDENTITY_ROLE.ADMIN],

      [IDENTITY_PERMISSION.USER_READ],
    );
  });

  it('allows endpoints without additional authorization requirements', async () => {
    const context = createContext(
      TestController,

      'unrestricted',
    );

    await expect(guard.canActivate(context)).resolves.toBe(true);

    expect(authorization.resolve).not.toHaveBeenCalled();
  });

  it('allows ordinary public endpoints', async () => {
    const context = createContext(
      TestController,

      'publicEndpoint',

      false,
    );

    await expect(guard.canActivate(context)).resolves.toBe(true);

    expect(authorization.resolve).not.toHaveBeenCalled();
  });

  it('rejects protected endpoints without a principal', async () => {
    const context = createContext(
      TestController,

      'adminOnly',

      false,
    );

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    expect(authorization.resolve).not.toHaveBeenCalled();
  });

  it('allows an assigned role', async () => {
    await expect(
      guard.canActivate(
        createContext(
          TestController,

          'adminOnly',
        ),
      ),
    ).resolves.toBe(true);
  });

  it('rejects an unassigned role', async () => {
    grant([IDENTITY_ROLE.STUDENT]);

    await expect(
      guard.canActivate(
        createContext(
          TestController,

          'adminOnly',
        ),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('supports ANY role matching', async () => {
    grant([IDENTITY_ROLE.SUPER_ADMIN]);

    await expect(
      guard.canActivate(
        createContext(
          TestController,

          'anyAdmin',
        ),
      ),
    ).resolves.toBe(true);
  });

  it('supports ALL role matching', async () => {
    grant([IDENTITY_ROLE.ADMIN, IDENTITY_ROLE.SUPPORT_AGENT]);

    await expect(
      guard.canActivate(
        createContext(
          TestController,

          'multipleRoles',
        ),
      ),
    ).resolves.toBe(true);
  });

  it('rejects incomplete ALL role requirements', async () => {
    await expect(
      guard.canActivate(
        createContext(
          TestController,

          'multipleRoles',
        ),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows a granted permission', async () => {
    await expect(
      guard.canActivate(
        createContext(
          TestController,

          'readUser',
        ),
      ),
    ).resolves.toBe(true);
  });

  it('rejects a missing permission', async () => {
    grant([IDENTITY_ROLE.ADMIN]);

    await expect(
      guard.canActivate(
        createContext(
          TestController,

          'readUser',
        ),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('supports ALL permission matching', async () => {
    grant(
      [IDENTITY_ROLE.ADMIN],

      [IDENTITY_PERMISSION.USER_READ, IDENTITY_PERMISSION.USER_LIST],
    );

    await expect(
      guard.canActivate(
        createContext(
          TestController,

          'allPermissions',
        ),
      ),
    ).resolves.toBe(true);
  });

  it('rejects incomplete ALL permission requirements', async () => {
    await expect(
      guard.canActivate(
        createContext(
          TestController,

          'allPermissions',
        ),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('supports ANY permission matching', async () => {
    await expect(
      guard.canActivate(
        createContext(
          TestController,

          'anyPermission',
        ),
      ),
    ).resolves.toBe(true);
  });

  it('rejects when no permission matches', async () => {
    grant(
      [],

      [IDENTITY_PERMISSION.ROLE_READ],
    );

    await expect(
      guard.canActivate(
        createContext(
          TestController,

          'anyPermission',
        ),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('requires both roles and permissions', async () => {
    await expect(
      guard.canActivate(
        createContext(
          TestController,

          'combinedPolicy',
        ),
      ),
    ).resolves.toBe(true);
  });

  it('rejects matching roles without permissions', async () => {
    grant([IDENTITY_ROLE.ADMIN]);

    await expect(
      guard.canActivate(
        createContext(
          TestController,

          'combinedPolicy',
        ),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects matching permissions without roles', async () => {
    grant(
      [IDENTITY_ROLE.STUDENT],

      [IDENTITY_PERMISSION.USER_READ],
    );

    await expect(
      guard.canActivate(
        createContext(
          TestController,

          'combinedPolicy',
        ),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('enforces controller-level requirements', async () => {
    await expect(
      guard.canActivate(
        createContext(
          RestrictedController,

          'defaultPolicy',
        ),
      ),
    ).resolves.toBe(true);
  });

  it('does not allow method roles to override controller roles', async () => {
    grant(
      [IDENTITY_ROLE.SUPPORT_AGENT],

      [IDENTITY_PERMISSION.USER_READ],
    );

    await expect(
      guard.canActivate(
        createContext(
          RestrictedController,

          'additionalRole',
        ),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows matching controller and method roles', async () => {
    grant(
      [IDENTITY_ROLE.ADMIN, IDENTITY_ROLE.SUPPORT_AGENT],

      [IDENTITY_PERMISSION.USER_READ],
    );

    await expect(
      guard.canActivate(
        createContext(
          RestrictedController,

          'additionalRole',
        ),
      ),
    ).resolves.toBe(true);
  });

  it('does not allow method permissions to override controller permissions', async () => {
    grant(
      [IDENTITY_ROLE.ADMIN],

      [IDENTITY_PERMISSION.SESSION_READ],
    );

    await expect(
      guard.canActivate(
        createContext(
          RestrictedController,

          'additionalPermission',
        ),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows matching controller and method permissions', async () => {
    grant(
      [IDENTITY_ROLE.ADMIN],

      [IDENTITY_PERMISSION.USER_READ, IDENTITY_PERMISSION.SESSION_READ],
    );

    await expect(
      guard.canActivate(
        createContext(
          RestrictedController,

          'additionalPermission',
        ),
      ),
    ).resolves.toBe(true);
  });

  it('rejects conflicting public and role metadata', async () => {
    await expect(
      guard.canActivate(
        createContext(
          TestController,

          'invalidPublicPolicy',

          false,
        ),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(authorization.resolve).not.toHaveBeenCalled();
  });

  it('rejects public methods inside restricted controllers', async () => {
    await expect(
      guard.canActivate(
        createContext(
          RestrictedController,

          'invalidPublicEndpoint',

          false,
        ),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('does not implicitly authorize super administrators', async () => {
    grant([IDENTITY_ROLE.SUPER_ADMIN]);

    await expect(
      guard.canActivate(
        createContext(
          TestController,

          'readUser',
        ),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('resolves authorization only once per guard execution', async () => {
    await guard.canActivate(
      createContext(
        TestController,

        'combinedPolicy',
      ),
    );

    expect(authorization.resolve).toHaveBeenCalledExactlyOnceWith(userId);
  });

  it('fails closed when authorization storage is unavailable', async () => {
    authorization.resolve.mockRejectedValue(
      new ServiceUnavailableException('Authorization temporarily unavailable'),
    );

    await expect(
      guard.canActivate(
        createContext(
          TestController,

          'adminOnly',
        ),
      ),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
