import 'reflect-metadata';

import { describe, expect, it } from 'vitest';

import { Reflector } from '@nestjs/core';

import {
  AUTHORIZATION_METADATA,
  AUTHORIZATION_MATCH_MODE,
} from '../constants/authorization.constants.js';

import { IDENTITY_ROLE } from '../constants/role.constants.js';

import type { IdentityRole } from '../constants/role.constants.js';

import { Roles, AllRoles } from './roles.decorator.js';

describe('Roles decorators', () => {
  const reflector = new Reflector();

  it('sets ANY role matching by default', () => {
    @Roles(IDENTITY_ROLE.ADMIN, IDENTITY_ROLE.SUPER_ADMIN)
    class TestController {}

    expect(
      reflector.get(
        AUTHORIZATION_METADATA.ROLES,

        TestController,
      ),
    ).toEqual({
      mode: AUTHORIZATION_MATCH_MODE.ANY,

      values: [IDENTITY_ROLE.ADMIN, IDENTITY_ROLE.SUPER_ADMIN],
    });
  });

  it('supports ALL role matching', () => {
    @AllRoles(IDENTITY_ROLE.ADMIN, IDENTITY_ROLE.SUPPORT_AGENT)
    class TestController {}

    expect(
      reflector.get(
        AUTHORIZATION_METADATA.ROLES,

        TestController,
      ),
    ).toEqual({
      mode: AUTHORIZATION_MATCH_MODE.ALL,

      values: [IDENTITY_ROLE.ADMIN, IDENTITY_ROLE.SUPPORT_AGENT],
    });
  });

  it('supports method-level metadata', () => {
    class TestController {
      @Roles(IDENTITY_ROLE.ADMIN)
      execute(): void {}
    }

    expect(
      reflector.get(
        AUTHORIZATION_METADATA.ROLES,

        TestController.prototype.execute,
      ),
    ).toEqual({
      mode: AUTHORIZATION_MATCH_MODE.ANY,

      values: [IDENTITY_ROLE.ADMIN],
    });
  });

  it('removes duplicate roles', () => {
    @Roles(IDENTITY_ROLE.ADMIN, IDENTITY_ROLE.ADMIN)
    class TestController {}

    expect(
      reflector.get(
        AUTHORIZATION_METADATA.ROLES,

        TestController,
      ),
    ).toEqual({
      mode: AUTHORIZATION_MATCH_MODE.ANY,

      values: [IDENTITY_ROLE.ADMIN],
    });
  });

  it('rejects empty role requirements', () => {
    expect(() => Roles()).toThrow('Invalid authorization requirement');
  });

  it('rejects empty ALL role requirements', () => {
    expect(() => AllRoles()).toThrow('Invalid authorization requirement');
  });

  it('rejects blank role values', () => {
    expect(() => Roles('' as IdentityRole)).toThrow(
      'Invalid authorization requirement',
    );
  });

  it('freezes authorization metadata', () => {
    @Roles(IDENTITY_ROLE.ADMIN)
    class TestController {}

    const metadata = reflector.get(
      AUTHORIZATION_METADATA.ROLES,

      TestController,
    );

    expect(Object.isFrozen(metadata)).toBe(true);

    expect(Object.isFrozen(metadata.values)).toBe(true);
  });
});
