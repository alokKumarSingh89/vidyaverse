import { describe, expect, it } from 'vitest';

import {
  assertSafeProvisioningEnvironment,
  parseSuperAdminArguments,
} from './super-admin-cli.util.js';

describe('SUPER_ADMIN provisioning CLI', () => {
  const userId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

  const environment = {
    NODE_ENV: 'development',

    ALLOW_SUPER_ADMIN_PROVISIONING: 'true',

    DATABASE_URL: 'postgresql://localhost:5434/identity_db',
  };

  describe('Argument validation', () => {
    it('accepts explicit provisioning arguments', () => {
      expect(
        parseSuperAdminArguments(['--user-id', userId, '--confirm']),
      ).toEqual({
        userId,
      });
    });

    it('normalizes uppercase identifiers', () => {
      expect(
        parseSuperAdminArguments([
          '--user-id',
          userId.toUpperCase(),
          '--confirm',
        ]),
      ).toEqual({
        userId,
      });
    });

    it.each([
      [],

      ['--user-id'],

      ['--user-id', userId],

      ['--user-id', 'invalid', '--confirm'],

      ['--email', userId, '--confirm'],

      ['--user-id', userId, '--force'],

      ['--user-id', userId, '--confirm', '--force'],
    ])('rejects invalid arguments %j', (...args) => {
      expect(() => parseSuperAdminArguments(args)).toThrow();
    });
  });

  describe('Environment validation', () => {
    it('allows explicitly enabled local development', () => {
      expect(() =>
        assertSafeProvisioningEnvironment(environment),
      ).not.toThrow();
    });

    it.each(['production', 'test', 'staging', undefined])(
      'rejects environment %s',
      (NODE_ENV) => {
        expect(() =>
          assertSafeProvisioningEnvironment({
            ...environment,

            NODE_ENV,
          }),
        ).toThrow();
      },
    );

    it.each([undefined, 'false', 'TRUE', '1', ''])(
      'rejects missing or invalid confirmation %s',
      (ALLOW_SUPER_ADMIN_PROVISIONING) => {
        expect(() =>
          assertSafeProvisioningEnvironment({
            ...environment,

            ALLOW_SUPER_ADMIN_PROVISIONING,
          }),
        ).toThrow();
      },
    );

    it.each([
      undefined,

      'invalid',

      'https://localhost/identity_db',

      'postgresql://localhost/identity_test_db',

      'postgresql://localhost/postgres',

      'postgresql://production.example.com/identity_db',

      'postgresql://localhost.example.com/identity_db',
    ])('rejects unsafe database URL %s', (DATABASE_URL) => {
      expect(() =>
        assertSafeProvisioningEnvironment({
          ...environment,

          DATABASE_URL,
        }),
      ).toThrow();
    });

    it.each([
      'postgresql://127.0.0.1:5434/identity_db',

      'postgresql://localhost:5434/identity_db',

      'postgresql://[::1]:5434/identity_db',

      'postgres://localhost:5434/identity_db',
    ])('accepts local database URL %s', (DATABASE_URL) => {
      expect(() =>
        assertSafeProvisioningEnvironment({
          ...environment,

          DATABASE_URL,
        }),
      ).not.toThrow();
    });
  });
});
