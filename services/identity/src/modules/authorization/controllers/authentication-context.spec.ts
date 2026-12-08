import {
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthorizationController } from './authorization.controller.js';

import type { AuthorizationService } from '../services/authorization.service.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

describe('Authentication context endpoint', () => {
  const principal: AuthenticatedPrincipal = {
    userId: '11111111-1111-4111-8111-111111111111',
    sessionId: '22222222-2222-4222-8222-222222222222',
    tokenId: '33333333-3333-4333-8333-333333333333',
    issuedAt: 1000,
    expiresAt: 1300,
  };

  const resolve = vi.fn<AuthorizationService['resolve']>();

  const authorization = {
    resolve,
  } as unknown as AuthorizationService;

  const controller = new AuthorizationController(authorization);

  beforeEach(() => {
    resolve.mockReset();

    resolve.mockResolvedValue({
      userId: principal.userId,
      roles: ['CONTENT_MANAGER'],
      permissions: ['curriculum.read', 'curriculum.create'],
    });
  });

  it('returns the authenticated user and session identifiers', async () => {
    const result = await controller.getAuthenticationContext(principal);

    expect(result).toEqual({
      userId: principal.userId,
      sessionId: principal.sessionId,
      permissions: ['curriculum.read', 'curriculum.create'],
    });
  });

  it('resolves permissions for the authenticated user', async () => {
    await controller.getAuthenticationContext(principal);

    expect(resolve).toHaveBeenCalledExactlyOnceWith(principal.userId);
  });

  it('does not expose token metadata or roles', async () => {
    const result = await controller.getAuthenticationContext(principal);

    expect(result).not.toHaveProperty('tokenId');
    expect(result).not.toHaveProperty('issuedAt');
    expect(result).not.toHaveProperty('expiresAt');
    expect(result).not.toHaveProperty('roles');
  });

  it('supports users without permissions', async () => {
    resolve.mockResolvedValue({
      userId: principal.userId,
      roles: [],
      permissions: [],
    });

    const result = await controller.getAuthenticationContext(principal);

    expect(result.permissions).toEqual([]);
  });

  it('returns an immutable context', async () => {
    const result = await controller.getAuthenticationContext(principal);

    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.permissions)).toBe(true);
  });

  it('resolves permissions again on every request', async () => {
    await controller.getAuthenticationContext(principal);

    resolve.mockResolvedValue({
      userId: principal.userId,
      roles: [],
      permissions: [],
    });

    const result = await controller.getAuthenticationContext(principal);

    expect(resolve).toHaveBeenCalledTimes(2);
    expect(result.permissions).toEqual([]);
  });

  it('rejects an ineligible account', async () => {
    resolve.mockRejectedValue(new ForbiddenException());

    await expect(
      controller.getAuthenticationContext(principal),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('fails closed when authorization is unavailable', async () => {
    resolve.mockRejectedValue(new ServiceUnavailableException());

    await expect(
      controller.getAuthenticationContext(principal),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('preserves the existing authorization endpoint', async () => {
    const result = await controller.getAuthorization(principal);

    expect(result).toEqual({
      userId: principal.userId,
      roles: ['CONTENT_MANAGER'],
      permissions: ['curriculum.read', 'curriculum.create'],
    });
  });
});
