import 'reflect-metadata';

import { Reflector } from '@nestjs/core';

import { describe, expect, it } from 'vitest';

import { CURRICULUM_PERMISSION } from '../constants/curriculum-permission.constants.js';

import { RequirePermissions, REQUIRED_PERMISSIONS_KEY } from './require-permissions.decorator.js';

describe('RequirePermissions', () => {
  const reflector = new Reflector();

  it('stores controller permission metadata', () => {
    @RequirePermissions(CURRICULUM_PERMISSION.READ)
    class TestController {}

    expect(reflector.get(REQUIRED_PERMISSIONS_KEY, TestController)).toEqual([
      CURRICULUM_PERMISSION.READ,
    ]);
  });

  it('stores handler permission metadata', () => {
    class TestController {
      @RequirePermissions(CURRICULUM_PERMISSION.PUBLISH)
      publish() {}
    }

    expect(reflector.get(REQUIRED_PERMISSIONS_KEY, TestController.prototype.publish)).toEqual([
      CURRICULUM_PERMISSION.PUBLISH,
    ]);
  });

  it('removes duplicate permissions', () => {
    @RequirePermissions(CURRICULUM_PERMISSION.READ, CURRICULUM_PERMISSION.READ)
    class TestController {}

    expect(reflector.get(REQUIRED_PERMISSIONS_KEY, TestController)).toEqual([
      CURRICULUM_PERMISSION.READ,
    ]);
  });

  it('rejects empty permission declarations', () => {
    expect(() => RequirePermissions()).toThrow('At least one curriculum permission is required');
  });

  it('freezes permission metadata', () => {
    @RequirePermissions(CURRICULUM_PERMISSION.READ)
    class TestController {}

    expect(Object.isFrozen(reflector.get(REQUIRED_PERMISSIONS_KEY, TestController))).toBe(true);
  });

  it('merges controller and handler permissions', () => {
    @RequirePermissions(CURRICULUM_PERMISSION.READ)
    class TestController {
      @RequirePermissions(CURRICULUM_PERMISSION.PUBLISH)
      publish() {}
    }

    const permissions = reflector.getAllAndMerge<string[]>(REQUIRED_PERMISSIONS_KEY, [
      TestController.prototype.publish,
      TestController,
    ]);

    expect(permissions).toEqual(
      expect.arrayContaining([CURRICULUM_PERMISSION.READ, CURRICULUM_PERMISSION.PUBLISH]),
    );

    expect(permissions).toHaveLength(2);
  });
});
