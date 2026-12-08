import { validate } from 'class-validator';

import { describe, expect, it } from 'vitest';

import { RoleCode, StepUpOperation } from '../../../generated/prisma/enums.js';

import { CreateRolePermissionChallengeDto } from './create-role-permission-challenge.dto.js';

import { CreateStepUpChallengeDto } from './create-step-up-challenge.dto.js';

function createDto(overrides: Record<string, unknown> = {}) {
  return Object.assign(new CreateRolePermissionChallengeDto(), {
    roleCode: RoleCode.ADMIN,
    expectedPermissions: ['curriculum.read'],
    permissions: ['curriculum.read', 'curriculum.create'],
    password: 'test-password',
    ...overrides,
  });
}

describe('Role permission challenge DTO', () => {
  it('accepts a valid permission change', async () => {
    expect(await validate(createDto())).toHaveLength(0);
  });

  it('rejects duplicate permissions', async () => {
    const errors = await validate(
      createDto({
        permissions: ['curriculum.read', 'curriculum.read'],
      }),
    );

    expect(errors.length).toBeGreaterThan(0);
  });

  it('rejects an invalid role', async () => {
    expect(await validate(createDto({ roleCode: 'UNKNOWN' }))).not.toHaveLength(
      0,
    );
  });

  it('requires a password', async () => {
    expect(await validate(createDto({ password: '' }))).not.toHaveLength(0);
  });

  it('accepts an empty resulting permission set', async () => {
    expect(await validate(createDto({ permissions: [] }))).toHaveLength(0);
  });

  it('rejects permission operations in the legacy DTO', async () => {
    const dto = Object.assign(new CreateStepUpChallengeDto(), {
      targetUserId: '11111111-1111-4111-8111-111111111111',
      roleCode: RoleCode.ADMIN,
      operation: StepUpOperation.UPDATE_ROLE_PERMISSIONS,
      password: 'test-password',
    });

    const errors = await validate(dto);

    expect(errors.some((error) => error.property === 'operation')).toBe(true);
  });
});
