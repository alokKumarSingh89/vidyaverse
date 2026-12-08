import { Reflector } from '@nestjs/core';

import { describe, expect, it, vi } from 'vitest';

import { RoleCode } from '../../../generated/prisma/enums.js';

import { AUTHORIZATION_METADATA } from '../../authorization/constants/authorization.constants.js';

import { ADMIN_RATE_LIMIT_METADATA } from '../../authorization/constants/admin-rate-limit.constants.js';

import { IDENTITY_PERMISSION } from '../../authorization/constants/permission.constants.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import { ACCOUNT_LIFECYCLE_AUDIT_POLICY } from '../constants/account-lifecycle-audit.constants.js';

import type { AccountLifecycleAuditReadService } from '../services/account-lifecycle-audit-read.service.js';

import { AdminAccountLifecycleAuditController } from './admin-account-lifecycle-audit.controller.js';

describe('AdminAccountLifecycleAuditController', () => {
  const reflector = new Reflector();

  const principal = {
    userId: '11111111-1111-4111-8111-111111111111',
    sessionId: '22222222-2222-4222-8222-222222222222',
  } as AuthenticatedPrincipal;

  it('forwards authenticated actor and query', async () => {
    const list = vi.fn();

    const controller = new AdminAccountLifecycleAuditController({
      list,
    } as unknown as AccountLifecycleAuditReadService);

    const query = { limit: 20, offset: 0 };

    await controller.list(principal, query);

    expect(list).toHaveBeenCalledWith(
      {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },
      query,
    );
  });

  it('requires SUPER_ADMIN exclusively', () => {
    expect(
      reflector.get(
        AUTHORIZATION_METADATA.ROLES,
        AdminAccountLifecycleAuditController,
      ),
    ).toMatchObject({
      mode: 'ANY',
      values: [RoleCode.SUPER_ADMIN],
    });
  });

  it('requires AUDIT_READ permission', () => {
    expect(
      reflector.get(
        AUTHORIZATION_METADATA.PERMISSIONS,
        AdminAccountLifecycleAuditController.prototype.list,
      ),
    ).toMatchObject({
      mode: 'ALL',
      values: [IDENTITY_PERMISSION.AUDIT_READ],
    });
  });

  it('applies the audit rate limit', () => {
    expect(
      reflector.get(
        ADMIN_RATE_LIMIT_METADATA,
        AdminAccountLifecycleAuditController.prototype.list,
      ),
    ).toEqual(ACCOUNT_LIFECYCLE_AUDIT_POLICY.rateLimit);
  });
});
