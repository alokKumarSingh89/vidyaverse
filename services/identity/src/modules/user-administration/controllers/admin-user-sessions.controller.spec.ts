import { Reflector } from '@nestjs/core';

import { describe, expect, it, vi } from 'vitest';

import { AUTHORIZATION_METADATA } from '../../authorization/constants/authorization.constants.js';

import { ADMIN_RATE_LIMIT_METADATA } from '../../authorization/constants/admin-rate-limit.constants.js';

import { IDENTITY_PERMISSION } from '../../authorization/constants/permission.constants.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import { ADMIN_SESSION_MANAGEMENT_POLICY } from '../constants/admin-session-management.constants.js';

import type { AdminSessionManagementService } from '../services/admin-session-management.service.js';

import { AdminUserSessionsController } from './admin-user-sessions.controller.js';

describe('AdminUserSessionsController', () => {
  const principal = {
    userId: '11111111-1111-4111-8111-111111111111',
    sessionId: '22222222-2222-4222-8222-222222222222',
  } as AuthenticatedPrincipal;

  const targetUserId = '33333333-3333-4333-8333-333333333333';

  const sessionId = '44444444-4444-4444-8444-444444444444';

  const body = {
    reason: 'Account security investigation',
  };

  const reflector = new Reflector();

  function createController() {
    const service = {
      listSessions: vi.fn(),
      revoke: vi.fn(),
    };

    const controller = new AdminUserSessionsController(
      service as unknown as AdminSessionManagementService,
    );

    return { service, controller };
  }

  it('forwards listing parameters', async () => {
    const { service, controller } = createController();

    await controller.listSessions(principal, targetUserId, {
      limit: 20,
      offset: 0,
    });

    expect(service.listSessions).toHaveBeenCalledWith({
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },
      targetUserId,
      limit: 20,
      offset: 0,
    });
  });

  it('forwards the individual session identifier', async () => {
    const { service, controller } = createController();

    await controller.revokeSession(principal, targetUserId, sessionId, body);

    expect(service.revoke).toHaveBeenCalledWith({
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },
      targetUserId,
      sessionId,
      reason: body.reason,
    });
  });

  it('does not forward a session identifier for revoke-all', async () => {
    const { service, controller } = createController();

    await controller.revokeAllSessions(principal, targetUserId, body);

    expect(service.revoke).toHaveBeenCalledWith({
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },
      targetUserId,
      reason: body.reason,
    });
  });

  it.each([
    ['listSessions', IDENTITY_PERMISSION.SESSION_READ],
    ['revokeSession', IDENTITY_PERMISSION.SESSION_REVOKE],
    ['revokeAllSessions', IDENTITY_PERMISSION.SESSION_REVOKE],
  ] as const)(
    'protects %s with the required permission',
    (method, permission) => {
      expect(
        reflector.get(
          AUTHORIZATION_METADATA.PERMISSIONS,
          AdminUserSessionsController.prototype[method],
        ),
      ).toMatchObject({
        mode: 'ALL',
        values: [permission],
      });
    },
  );

  it.each([
    ['listSessions', 'LIST'],
    ['revokeSession', 'REVOKE'],
    ['revokeAllSessions', 'REVOKE_ALL'],
  ] as const)('applies the correct rate limit to %s', (method, policy) => {
    expect(
      reflector.get(
        ADMIN_RATE_LIMIT_METADATA,
        AdminUserSessionsController.prototype[method],
      ),
    ).toEqual(ADMIN_SESSION_MANAGEMENT_POLICY.rateLimit[policy]);
  });

  it('uses independent rate limit buckets', () => {
    const names = Object.values(ADMIN_SESSION_MANAGEMENT_POLICY.rateLimit).map(
      (policy) => policy.name,
    );

    expect(new Set(names).size).toBe(3);
  });
});
