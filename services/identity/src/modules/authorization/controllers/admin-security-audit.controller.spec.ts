import { Reflector } from '@nestjs/core';

import { describe, expect, it, vi } from 'vitest';

import { RoleCode } from '../../../generated/prisma/enums.js';

import type { SecurityAuditReadService } from '../../security-audit/services/security-audit-read.service.js';

import { AUTHORIZATION_METADATA } from '../constants/authorization.constants.js';

import { IDENTITY_PERMISSION } from '../constants/permission.constants.js';

import {
  ADMIN_RATE_LIMIT_METADATA,
  ADMIN_RATE_LIMIT_POLICY,
} from '../constants/admin-rate-limit.constants.js';

import { AdminSecurityAuditController } from './admin-security-audit.controller.js';

describe('AdminSecurityAuditController', () => {
  const reflector = new Reflector();

  it('requires SUPER_ADMIN', () => {
    const metadata = reflector.get(
      AUTHORIZATION_METADATA.ROLES,

      AdminSecurityAuditController,
    );

    expect(metadata).toMatchObject({
      values: [RoleCode.SUPER_ADMIN],
    });
  });

  it('requires explicit audit permission', () => {
    const metadata = reflector.get(
      AUTHORIZATION_METADATA.PERMISSIONS,

      AdminSecurityAuditController.prototype.list,
    );

    expect(metadata).toMatchObject({
      values: [IDENTITY_PERMISSION.AUDIT_READ],

      mode: 'ALL',
    });
  });

  it('uses the audit rate-limit policy', () => {
    expect(
      reflector.get(
        ADMIN_RATE_LIMIT_METADATA,

        AdminSecurityAuditController.prototype.list,
      ),
    ).toEqual(ADMIN_RATE_LIMIT_POLICY.AUDIT_READ);
  });

  it('delegates validated filters to the service', async () => {
    const result = {
      items: [],

      pagination: {
        limit: 20,

        hasMore: false,

        nextCursor: null,
      },
    };

    const service = {
      list: vi.fn().mockResolvedValue(result),
    };

    const controller = new AdminSecurityAuditController(
      service as unknown as SecurityAuditReadService,
    );

    const query = {
      limit: 20,

      roleCode: RoleCode.ADMIN,
    };

    await expect(controller.list(query)).resolves.toEqual(result);

    expect(service.list).toHaveBeenCalledExactlyOnceWith(query);
  });
});
