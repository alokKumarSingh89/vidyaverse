import 'reflect-metadata';

import { GUARDS_METADATA } from '@nestjs/common/constants';

import { Reflector } from '@nestjs/core';

import { describe, expect, it } from 'vitest';

import { Authorize } from './authorize.decorator.js';

import { REQUIRED_PERMISSIONS_KEY } from './require-permissions.decorator.js';

import { CURRICULUM_PERMISSION } from '../constants/curriculum-permission.constants.js';

import { CurriculumAuthenticationGuard } from '../../authentication/guards/curriculum-authentication.guard.js';

import { CurriculumPermissionGuard } from '../guards/curriculum-permission.guard.js';

const reflector = new Reflector();

@Authorize(CURRICULUM_PERMISSION.READ)
class TestController {
  @Authorize(CURRICULUM_PERMISSION.CREATE)
  create(): void {}

  @Authorize(CURRICULUM_PERMISSION.UPDATE, CURRICULUM_PERMISSION.PUBLISH)
  publish(): void {}

  @Authorize(CURRICULUM_PERMISSION.READ, CURRICULUM_PERMISSION.READ)
  duplicatePermissions(): void {}

  unprotected(): void {}
}

describe('Authorize decorator', () => {
  it('registers the required permission on a method', () => {
    const permissions = reflector.get<readonly string[]>(
      REQUIRED_PERMISSIONS_KEY,
      TestController.prototype.create,
    );

    expect(permissions).toEqual([CURRICULUM_PERMISSION.CREATE]);
  });

  it('supports multiple required permissions', () => {
    const permissions = reflector.get<readonly string[]>(
      REQUIRED_PERMISSIONS_KEY,
      TestController.prototype.publish,
    );

    expect(permissions).toEqual([CURRICULUM_PERMISSION.UPDATE, CURRICULUM_PERMISSION.PUBLISH]);
  });

  it('registers authentication before authorization', () => {
    const guards = reflector.get<readonly unknown[]>(
      GUARDS_METADATA,
      TestController.prototype.create,
    );

    expect(guards).toEqual([CurriculumAuthenticationGuard, CurriculumPermissionGuard]);
  });

  it('registers both guards for multiple permissions', () => {
    const guards = reflector.get<readonly unknown[]>(
      GUARDS_METADATA,
      TestController.prototype.publish,
    );

    expect(guards).toEqual([CurriculumAuthenticationGuard, CurriculumPermissionGuard]);
  });

  it('supports class-level permission requirements', () => {
    const permissions = reflector.get<readonly string[]>(REQUIRED_PERMISSIONS_KEY, TestController);

    expect(permissions).toEqual([CURRICULUM_PERMISSION.READ]);
  });

  it('supports class-level authentication and permission guards', () => {
    const guards = reflector.get<readonly unknown[]>(GUARDS_METADATA, TestController);

    expect(guards).toEqual([CurriculumAuthenticationGuard, CurriculumPermissionGuard]);
  });

  it('combines class and method permission requirements', () => {
    const permissions = reflector.getAllAndMerge<string[]>(REQUIRED_PERMISSIONS_KEY, [
      TestController.prototype.publish,
      TestController,
    ]);

    expect(permissions).toHaveLength(3);

    expect(permissions).toEqual(
      expect.arrayContaining([
        CURRICULUM_PERMISSION.READ,
        CURRICULUM_PERMISSION.UPDATE,
        CURRICULUM_PERMISSION.PUBLISH,
      ]),
    );
  });

  it('removes duplicate permission requirements', () => {
    const permissions = reflector.get<readonly string[]>(
      REQUIRED_PERMISSIONS_KEY,
      TestController.prototype.duplicatePermissions,
    );

    expect(permissions).toEqual([CURRICULUM_PERMISSION.READ]);
  });

  it('stores immutable permission metadata', () => {
    const permissions = reflector.get<readonly string[]>(
      REQUIRED_PERMISSIONS_KEY,
      TestController.prototype.publish,
    );

    expect(Object.isFrozen(permissions)).toBe(true);
  });

  it('rejects an empty permission policy', () => {
    expect(() => Authorize()).toThrow();
  });

  it('does not add method metadata to unrelated methods', () => {
    const permissions = reflector.get<readonly string[]>(
      REQUIRED_PERMISSIONS_KEY,
      TestController.prototype.unprotected,
    );

    expect(permissions).toBeUndefined();

    const guards = reflector.get<readonly unknown[]>(
      GUARDS_METADATA,
      TestController.prototype.unprotected,
    );

    expect(guards).toBeUndefined();
  });

  it('retains class-level permissions for methods without their own policy', () => {
    const permissions = reflector.getAllAndMerge<string[]>(REQUIRED_PERMISSIONS_KEY, [
      TestController.prototype.unprotected,
      TestController,
    ]);

    expect(permissions).toEqual([CURRICULUM_PERMISSION.READ]);
  });
});
