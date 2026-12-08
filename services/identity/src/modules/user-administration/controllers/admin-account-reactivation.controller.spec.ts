import { Reflector } from '@nestjs/core';

import { describe, expect, it, vi } from 'vitest';

import { RoleCode, UserStatus } from '../../../generated/prisma/enums.js';

import { AUTHORIZATION_METADATA } from '../../authorization/constants/authorization.constants.js';

import { ADMIN_RATE_LIMIT_METADATA } from '../../authorization/constants/admin-rate-limit.constants.js';

import { IDENTITY_PERMISSION } from '../../authorization/constants/permission.constants.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import { ADMIN_USER_RATE_LIMIT_POLICY } from '../constants/admin-user-rate-limit.constants.js';

import type { AccountReactivationService } from '../services/account-reactivation.service.js';

import { AdminAccountReactivationController } from './admin-account-reactivation.controller.js';

describe('AdminAccountReactivationController', () => {
  const principal = {
    userId: '11111111-1111-4111-8111-111111111111',
    sessionId: '22222222-2222-4222-8222-222222222222',
  } as AuthenticatedPrincipal;

  const targetUserId = '33333333-3333-4333-8333-333333333333';

  const body = {
    reason: 'Account investigation completed',
  };

  const reflector = new Reflector();

  it('forwards the authenticated actor and target', async () => {
    const result = {
      success: true,
      userId: targetUserId,
      previousStatus: UserStatus.SUSPENDED,
      status: UserStatus.ACTIVE,
      changed: true,
      revokedSessions: 0,
    };

    const reactivate = vi.fn().mockResolvedValue(result);

    const controller = new AdminAccountReactivationController({
      reactivate,
    } as unknown as AccountReactivationService);

    await expect(
      controller.reactivate(principal, targetUserId, body),
    ).resolves.toEqual(result);

    expect(reactivate).toHaveBeenCalledWith({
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
        AdminAccountReactivationController,
      ),
    ).toMatchObject({
      mode: 'ANY',
      values: expect.arrayContaining([RoleCode.ADMIN, RoleCode.SUPER_ADMIN]),
    });
  });

  it('requires USER_REACTIVATE permission', () => {
    expect(
      reflector.get(
        AUTHORIZATION_METADATA.PERMISSIONS,
        AdminAccountReactivationController.prototype.reactivate,
      ),
    ).toMatchObject({
      mode: 'ALL',
      values: [IDENTITY_PERMISSION.USER_REACTIVATE],
    });
  });

  it('applies the reactivation rate limit', () => {
    expect(
      reflector.get(
        ADMIN_RATE_LIMIT_METADATA,
        AdminAccountReactivationController.prototype.reactivate,
      ),
    ).toEqual(ADMIN_USER_RATE_LIMIT_POLICY.USER_REACTIVATE);
  });

  it('uses an independent suspension and reactivation quota', () => {
    expect(ADMIN_USER_RATE_LIMIT_POLICY.USER_REACTIVATE.name).not.toBe(
      ADMIN_USER_RATE_LIMIT_POLICY.USER_SUSPEND.name,
    );
  });

  it('propagates service failures', async () => {
    const error = new Error('Service unavailable');

    const controller = new AdminAccountReactivationController({
      reactivate: vi.fn().mockRejectedValue(error),
    } as unknown as AccountReactivationService);

    await expect(
      controller.reactivate(principal, targetUserId, body),
    ).rejects.toBe(error);
  });
});
