import 'reflect-metadata';

import { describe, expect, it } from 'vitest';

import { Reflector } from '@nestjs/core';

import {
  AUTHORIZATION_METADATA,
  AUTHORIZATION_MATCH_MODE,
} from '../constants/authorization.constants.js';

import { IDENTITY_PERMISSION } from '../constants/permission.constants.js';

import type { IdentityPermission } from '../constants/permission.constants.js';

import { Permissions, AnyPermission } from './permissions.decorator.js';

describe('Permission decorators', () => {
  const reflector = new Reflector();

  it('requires ALL permissions by default', () => {
    @Permissions(IDENTITY_PERMISSION.USER_READ, IDENTITY_PERMISSION.USER_LIST)
    class TestController {}

    expect(
      reflector.get(
        AUTHORIZATION_METADATA.PERMISSIONS,

        TestController,
      ),
    ).toEqual({
      mode: AUTHORIZATION_MATCH_MODE.ALL,

      values: [IDENTITY_PERMISSION.USER_READ, IDENTITY_PERMISSION.USER_LIST],
    });
  });

  it('supports ANY permission matching', () => {
    @AnyPermission(IDENTITY_PERMISSION.USER_READ, IDENTITY_PERMISSION.USER_LIST)
    class TestController {}

    expect(
      reflector.get(
        AUTHORIZATION_METADATA.PERMISSIONS,

        TestController,
      ),
    ).toEqual({
      mode: AUTHORIZATION_MATCH_MODE.ANY,

      values: [IDENTITY_PERMISSION.USER_READ, IDENTITY_PERMISSION.USER_LIST],
    });
  });

  it('supports method-level metadata', () => {
    class TestController {
      @Permissions(IDENTITY_PERMISSION.ROLE_ASSIGN)
      execute(): void {}
    }

    expect(
      reflector.get(
        AUTHORIZATION_METADATA.PERMISSIONS,

        TestController.prototype.execute,
      ),
    ).toEqual({
      mode: AUTHORIZATION_MATCH_MODE.ALL,

      values: [IDENTITY_PERMISSION.ROLE_ASSIGN],
    });
  });

  it('removes duplicate permissions', () => {
    @Permissions(IDENTITY_PERMISSION.USER_READ, IDENTITY_PERMISSION.USER_READ)
    class TestController {}

    expect(
      reflector.get(
        AUTHORIZATION_METADATA.PERMISSIONS,

        TestController,
      ),
    ).toEqual({
      mode: AUTHORIZATION_MATCH_MODE.ALL,

      values: [IDENTITY_PERMISSION.USER_READ],
    });
  });

  it('rejects empty permission requirements', () => {
    expect(() => Permissions()).toThrow('Invalid authorization requirement');
  });

  it('rejects empty ANY permission requirements', () => {
    expect(() => AnyPermission()).toThrow('Invalid authorization requirement');
  });

  it('rejects blank permission values', () => {
    expect(() => Permissions('' as IdentityPermission)).toThrow(
      'Invalid authorization requirement',
    );
  });

  it('freezes permission metadata', () => {
    @Permissions(IDENTITY_PERMISSION.USER_READ)
    class TestController {}

    const metadata = reflector.get(
      AUTHORIZATION_METADATA.PERMISSIONS,

      TestController,
    );

    expect(Object.isFrozen(metadata)).toBe(true);

    expect(Object.isFrozen(metadata.values)).toBe(true);
  });
});
