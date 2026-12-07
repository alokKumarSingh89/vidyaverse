import { describe, expect, it } from 'vitest';

import { resolvePostgresSchema } from './postgres-schema.util.js';

describe('resolvePostgresSchema', () => {
  const databaseUrl = 'postgresql://localhost:5434/identity_test_db';

  it('defaults to the public schema', () => {
    const result = resolvePostgresSchema(databaseUrl);

    expect(result.schema).toBe('public');

    expect(result.options).toBe('-c search_path=public');
  });

  it('supports an explicit public schema', () => {
    const result = resolvePostgresSchema(`${databaseUrl}?schema=public`);

    expect(result.schema).toBe('public');
  });

  it('supports isolated bootstrap schemas', () => {
    const schema = 'bootstrap_1234567890abcdef';

    const result = resolvePostgresSchema(`${databaseUrl}?schema=${schema}`);

    expect(result.schema).toBe(schema);

    expect(result.options).toBe(`-c search_path=${schema}`);
  });

  it('removes the Prisma-specific schema parameter', () => {
    const result = resolvePostgresSchema(
      `${databaseUrl}?schema=bootstrap_test`,
    );

    const url = new URL(result.connectionString);

    expect(url.searchParams.has('schema')).toBe(false);
  });

  it('preserves other connection parameters', () => {
    const result = resolvePostgresSchema(
      `${databaseUrl}?schema=public&sslmode=disable`,
    );

    const url = new URL(result.connectionString);

    expect(url.searchParams.get('sslmode')).toBe('disable');
  });

  it('preserves database credentials', () => {
    const result = resolvePostgresSchema(
      'postgresql://test_user:test_password@localhost:5434/identity_test_db',
    );

    const url = new URL(result.connectionString);

    expect(url.username).toBe('test_user');

    expect(url.password).toBe('test_password');
  });

  it.each([
    '',
    '123schema',
    'schema-name',
    'schema.name',
    'schema name',
    'PUBLIC',
    'public,other',
    'public;DROP TABLE users',
    'a'.repeat(64),
  ])('rejects invalid schema %j', (schema) => {
    expect(() =>
      resolvePostgresSchema(
        `${databaseUrl}?schema=${encodeURIComponent(schema)}`,
      ),
    ).toThrow('Invalid PostgreSQL schema');
  });

  it('rejects conflicting PostgreSQL options', () => {
    expect(() =>
      resolvePostgresSchema(`${databaseUrl}?options=-c%20search_path%3Dpublic`),
    ).toThrow('Custom PostgreSQL connection options are not supported');
  });

  it('rejects non-PostgreSQL protocols', () => {
    expect(() => resolvePostgresSchema('https://localhost/database')).toThrow(
      'Invalid PostgreSQL protocol',
    );
  });

  it('rejects malformed connection URLs', () => {
    expect(() => resolvePostgresSchema('invalid')).toThrow();
  });
});
