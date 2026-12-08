import { Reflector } from '@nestjs/core';

import { describe, expect, it, vi } from 'vitest';

import { RoleCode, UserStatus } from '../../../generated/prisma/enums.js';

import { AUTHORIZATION_METADATA } from '../../authorization/constants/authorization.constants.js';

import { ADMIN_RATE_LIMIT_METADATA } from '../../authorization/constants/admin-rate-limit.constants.js';

import { IDENTITY_PERMISSION } from '../../authorization/constants/permission.constants.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import { ADMIN_USER_RATE_LIMIT_POLICY } from '../constants/admin-user-rate-limit.constants.js';

import type { AccountLifecycleService } from '../services/account-lifecycle.service.js';

import { AdminAccountLifecycleController } from './admin-account-lifecycle.controller.js';

describe('AdminAccountLifecycleController', () => {
  const principal = {
    userId: '11111111-1111-4111-8111-111111111111',
    sessionId: '22222222-2222-4222-8222-222222222222',
  } as AuthenticatedPrincipal;

  const targetUserId = '33333333-3333-4333-8333-333333333333';

  const body = {
    reason: 'Account security investigation',
  };

  const reflector = new Reflector();

  it('uses the authenticated actor and target identifier', async () => {
    const result = {
      success: true,
      userId: targetUserId,
      previousStatus: UserStatus.ACTIVE,
      status: UserStatus.SUSPENDED,
      changed: true,
      revokedSessions: 2,
    };

    const suspend = vi.fn().mockResolvedValue(result);

    const controller = new AdminAccountLifecycleController({
      suspend,
    } as unknown as AccountLifecycleService);

    await expect(
      controller.suspend(principal, targetUserId, body),
    ).resolves.toEqual(result);

    expect(suspend).toHaveBeenCalledWith({
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },
      targetUserId,
      reason: body.reason,
    });
  });

  it('requires an administrative role', () => {
    expect(
      reflector.get(
        AUTHORIZATION_METADATA.ROLES,
        AdminAccountLifecycleController,
      ),
    ).toMatchObject({
      mode: 'ANY',
      values: expect.arrayContaining([RoleCode.ADMIN, RoleCode.SUPER_ADMIN]),
    });
  });

  it('requires USER_SUSPEND permission', () => {
    expect(
      reflector.get(
        AUTHORIZATION_METADATA.PERMISSIONS,
        AdminAccountLifecycleController.prototype.suspend,
      ),
    ).toMatchObject({
      mode: 'ALL',
      values: [IDENTITY_PERMISSION.USER_SUSPEND],
    });
  });

  it('applies the suspension rate limit', () => {
    expect(
      reflector.get(
        ADMIN_RATE_LIMIT_METADATA,
        AdminAccountLifecycleController.prototype.suspend,
      ),
    ).toEqual(ADMIN_USER_RATE_LIMIT_POLICY.USER_SUSPEND);
  });

  it('propagates service errors', async () => {
    const error = new Error('Service failure');

    const controller = new AdminAccountLifecycleController({
      suspend: vi.fn().mockRejectedValue(error),
    } as unknown as AccountLifecycleService);

    await expect(
      controller.suspend(principal, targetUserId, body),
    ).rejects.toBe(error);
  });
});
