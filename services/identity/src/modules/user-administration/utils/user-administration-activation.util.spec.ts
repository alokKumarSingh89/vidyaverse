import { describe, expect, it } from 'vitest';

import {
  assertActivationEnvironment,
  parseActivationArguments,
} from './user-administration-activation.util.js';

describe('User administration activation safety', () => {
  const databaseUrl =
    'postgresql://identity:password@localhost:5434/identity_db';

  it('allows local development', () => {
    expect(() =>
      assertActivationEnvironment('development', databaseUrl),
    ).not.toThrow();
  });

  it.each(['production', 'test', 'staging', undefined])(
    'rejects environment %s',
    (environment) => {
      expect(() =>
        assertActivationEnvironment(environment, databaseUrl),
      ).toThrow();
    },
  );

  it.each([
    undefined,
    '',
    'invalid',
    'postgresql://remote.example.com/identity_db',
    'postgresql://localhost/identity_test_db',
    'postgresql://localhost/production',
    'mysql://localhost/identity_db',
    'postgresql://localhost/identity_db?schema=other',
    'postgresql://localhost/identity_db#other',
  ])('rejects unsafe database URL %s', (url) => {
    expect(() => assertActivationEnvironment('development', url)).toThrow();
  });

  it('accepts status without confirmation', () => {
    expect(parseActivationArguments(['status'])).toBe('status');
  });

  it.each(['enable', 'disable'])(
    'accepts confirmed operation %s',
    (operation) => {
      expect(
        parseActivationArguments([operation, '--confirm-user-administration']),
      ).toBe(operation);
    },
  );

  it.each([
    { args: [] },
    { args: ['enable'] },
    { args: ['disable'] },
    { args: ['unknown'] },
    { args: ['enable', '--confirm'] },
    { args: ['status', '--confirm-user-administration'] },
    {
      args: ['enable', '--confirm-user-administration', 'extra'],
    },
  ])('rejects invalid arguments %j', ({ args }) => {
    expect(() => parseActivationArguments(args)).toThrow();
  });
});

describe('Public schema activation compatibility', () => {
  it('allows the local public schema', () => {
    expect(() =>
      assertActivationEnvironment(
        'development',
        'postgresql://identity:password@localhost:5434/identity_db?schema=public',
      ),
    ).not.toThrow();
  });

  it('rejects additional connection parameters', () => {
    expect(() =>
      assertActivationEnvironment(
        'development',
        'postgresql://localhost:5434/identity_db?schema=public&options=invalid',
      ),
    ).toThrow();
  });
});
