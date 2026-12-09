import { describe, expect, it } from 'vitest';

import {
  isEditableRole,
  parsePermissionCodes,
  parsePermissionChallenge,
  parsePermissionVerification,
  permissionDifference,
} from './role-permission.validation';

const change = {
  roleCode: 'ADMIN',
  expectedPermissions: ['curriculum.read'],
  permissions: ['curriculum.read', 'curriculum.create'],
};

describe('Role permission validation', () => {
  it('allows registered editable roles', () => {
    expect(isEditableRole('ADMIN')).toBe(true);
  });

  it('protects SUPER_ADMIN', () => {
    expect(isEditableRole('SUPER_ADMIN')).toBe(false);
  });

  it('rejects unknown roles', () => {
    expect(isEditableRole('UNKNOWN')).toBe(false);
  });

  it('sorts permission codes', () => {
    expect(parsePermissionCodes(['curriculum.read', 'curriculum.create'])).toEqual([
      'curriculum.create',
      'curriculum.read',
    ]);
  });

  it('rejects duplicate permissions', () => {
    expect(parsePermissionCodes(['curriculum.read', 'curriculum.read'])).toBeNull();
  });

  it('accepts empty permission sets', () => {
    expect(parsePermissionCodes([])).toEqual([]);
  });

  it('rejects invalid permission codes', () => {
    expect(parsePermissionCodes(['../invalid'])).toBeNull();
  });

  it('rejects excessive permission counts', () => {
    expect(
      parsePermissionCodes(Array.from({ length: 501 }, (_, index) => `test.\${index}`)),
    ).toBeNull();
  });

  it('accepts valid challenge requests', () => {
    expect(
      parsePermissionChallenge({
        ...change,
        password: 'test-password',
      }),
    ).not.toBeNull();
  });

  it('requires a password', () => {
    expect(
      parsePermissionChallenge({
        ...change,
        password: '',
      }),
    ).toBeNull();
  });

  it('rejects unexpected request properties', () => {
    expect(
      parsePermissionChallenge({
        ...change,
        password: 'test-password',
        authorization: 'unexpected',
      }),
    ).toBeNull();
  });

  it('accepts valid OTP verification', () => {
    expect(
      parsePermissionVerification({
        ...change,
        challengeId: '11111111-1111-4111-8111-111111111111',
        otp: '123456',
      }),
    ).not.toBeNull();
  });

  it('rejects invalid challenge identifiers', () => {
    expect(
      parsePermissionVerification({
        ...change,
        challengeId: '../invalid',
        otp: '123456',
      }),
    ).toBeNull();
  });

  it('rejects invalid OTP values', () => {
    expect(
      parsePermissionVerification({
        ...change,
        challengeId: '11111111-1111-4111-8111-111111111111',
        otp: '12345',
      }),
    ).toBeNull();
  });

  it('calculates added and removed permissions', () => {
    expect(
      permissionDifference(
        ['curriculum.read', 'curriculum.archive'],
        ['curriculum.read', 'curriculum.create'],
      ),
    ).toEqual({
      added: ['curriculum.create'],
      removed: ['curriculum.archive'],
    });
  });
});
