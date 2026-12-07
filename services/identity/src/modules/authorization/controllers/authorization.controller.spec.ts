import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import { IDENTITY_ROLE } from '../constants/role.constants.js';

import { IDENTITY_PERMISSION } from '../constants/permission.constants.js';

import type { AuthorizationService } from '../services/authorization.service.js';

import { AuthorizationController } from './authorization.controller.js';

describe('AuthorizationController', () => {
  const principal: AuthenticatedPrincipal = {
    userId: 'c0a80101-0000-4000-8000-000000000001',

    sessionId: 'c0a80101-0000-4000-8000-000000000002',

    tokenId: 'c0a80101-0000-4000-8000-000000000003',

    issuedAt: 100,

    expiresAt: 400,
  };

  const authorization = {
    resolve: vi.fn(),
  };

  const snapshot = {
    userId: principal.userId,

    roles: [IDENTITY_ROLE.ADMIN],

    permissions: [IDENTITY_PERMISSION.USER_READ],
  };

  let controller: AuthorizationController;

  beforeEach(() => {
    vi.resetAllMocks();

    authorization.resolve.mockResolvedValue(snapshot);

    controller = new AuthorizationController(
      authorization as unknown as AuthorizationService,
    );
  });

  it('returns current user authorization', async () => {
    await expect(controller.getAuthorization(principal)).resolves.toEqual(
      snapshot,
    );
  });

  it('uses the authenticated user identifier', async () => {
    await controller.getAuthorization(principal);

    expect(authorization.resolve).toHaveBeenCalledExactlyOnceWith(
      principal.userId,
    );
  });

  it('supports users without roles or permissions', async () => {
    authorization.resolve.mockResolvedValue({
      userId: principal.userId,

      roles: [],

      permissions: [],
    });

    await expect(controller.getAuthorization(principal)).resolves.toEqual({
      userId: principal.userId,

      roles: [],

      permissions: [],
    });
  });

  it('propagates forbidden authorization failures', async () => {
    authorization.resolve.mockRejectedValue(
      new ForbiddenException('Insufficient privileges'),
    );

    await expect(controller.getAuthorization(principal)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('propagates infrastructure failures', async () => {
    authorization.resolve.mockRejectedValue(
      new ServiceUnavailableException('Authorization temporarily unavailable'),
    );

    await expect(controller.getAuthorization(principal)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
