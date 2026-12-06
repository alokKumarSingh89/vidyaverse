import { describe, expect, it } from 'vitest';

import { validateEnvironment } from './env.validation.js';

const TEST_ENCRYPTION_KEY = Buffer.alloc(32).toString('base64');

const validEnvironment = {
  NODE_ENV: 'test',

  DATABASE_URL:
    'postgresql://vidyaverse_identity:vidyaverse_local_dev_password@127.0.0.1:5434/identity_test_db?schema=public',

  OUTBOX_ENCRYPTION_KEY: TEST_ENCRYPTION_KEY,

  REGISTRATION_ENABLED: 'true',

  OUTBOX_WORKER_ENABLED: 'false',
};

describe('validateEnvironment', () => {
  it('applies default configuration values', () => {
    const result = validateEnvironment(validEnvironment);

    expect(result.NODE_ENV).toBe('test');
    expect(result.HOST).toBe('127.0.0.1');
    expect(result.PORT).toBe(3001);

    expect(result.DATABASE_POOL_MAX).toBe(10);
    expect(result.DATABASE_POOL_IDLE_TIMEOUT_MS).toBe(30000);
    expect(result.DATABASE_CONNECTION_TIMEOUT_MS).toBe(5000);
    expect(result.DATABASE_QUERY_TIMEOUT_MS).toBe(2000);

    expect(result.EMAIL_VERIFICATION_TTL_MINUTES).toBe(30);
    expect(result.OUTBOX_POLL_INTERVAL_MS).toBe(2000);

    expect(result.SMTP_HOST).toBe('127.0.0.1');
    expect(result.SMTP_PORT).toBe(1025);
    expect(result.SMTP_SECURE).toBe(false);
  });

  it('converts numeric strings into numbers', () => {
    const result = validateEnvironment({
      ...validEnvironment,

      PORT: '4000',

      DATABASE_POOL_MAX: '20',

      DATABASE_POOL_IDLE_TIMEOUT_MS: '15000',

      DATABASE_CONNECTION_TIMEOUT_MS: '3000',

      DATABASE_QUERY_TIMEOUT_MS: '5000',

      EMAIL_VERIFICATION_TTL_MINUTES: '60',

      OUTBOX_POLL_INTERVAL_MS: '5000',

      SMTP_PORT: '2525',
    });

    expect(result.PORT).toBe(4000);
    expect(result.DATABASE_POOL_MAX).toBe(20);
    expect(result.DATABASE_POOL_IDLE_TIMEOUT_MS).toBe(15000);
    expect(result.DATABASE_CONNECTION_TIMEOUT_MS).toBe(3000);
    expect(result.DATABASE_QUERY_TIMEOUT_MS).toBe(5000);
    expect(result.EMAIL_VERIFICATION_TTL_MINUTES).toBe(60);
    expect(result.OUTBOX_POLL_INTERVAL_MS).toBe(5000);
    expect(result.SMTP_PORT).toBe(2525);
  });

  it('rejects a missing database URL', () => {
    expect(() =>
      validateEnvironment({
        ...validEnvironment,

        DATABASE_URL: undefined,
      }),
    ).toThrow('DATABASE_URL');
  });

  it('rejects an unsupported database protocol', () => {
    expect(() =>
      validateEnvironment({
        ...validEnvironment,

        DATABASE_URL: 'mysql://localhost/identity_db',
      }),
    ).toThrow('DATABASE_URL is invalid');
  });

  it('rejects an invalid database pool size', () => {
    expect(() =>
      validateEnvironment({
        ...validEnvironment,

        DATABASE_POOL_MAX: '0',
      }),
    ).toThrow('DATABASE_POOL_MAX');
  });

  it('rejects an invalid database query timeout', () => {
    expect(() =>
      validateEnvironment({
        ...validEnvironment,

        DATABASE_QUERY_TIMEOUT_MS: '-1',
      }),
    ).toThrow('DATABASE_QUERY_TIMEOUT_MS');
  });

  it('accepts a valid 32-byte encryption key', () => {
    const result = validateEnvironment(validEnvironment);

    expect(result.OUTBOX_ENCRYPTION_KEY).toBe(TEST_ENCRYPTION_KEY);

    expect(Buffer.from(TEST_ENCRYPTION_KEY, 'base64')).toHaveLength(32);
  });

  it('rejects a missing encryption key', () => {
    expect(() =>
      validateEnvironment({
        ...validEnvironment,

        OUTBOX_ENCRYPTION_KEY: undefined,
      }),
    ).toThrow('OUTBOX_ENCRYPTION_KEY is required');
  });

  it('rejects an invalid encryption key', () => {
    expect(() =>
      validateEnvironment({
        ...validEnvironment,

        OUTBOX_ENCRYPTION_KEY: 'invalid-key',
      }),
    ).toThrow('OUTBOX_ENCRYPTION_KEY must be a base64 encoded 32-byte key');
  });

  it('rejects a 16-byte encryption key', () => {
    expect(() =>
      validateEnvironment({
        ...validEnvironment,

        OUTBOX_ENCRYPTION_KEY: Buffer.alloc(16).toString('base64'),
      }),
    ).toThrow('OUTBOX_ENCRYPTION_KEY must be a base64 encoded 32-byte key');
  });

  it('converts boolean strings into boolean values', () => {
    const result = validateEnvironment({
      ...validEnvironment,

      REGISTRATION_ENABLED: 'true',

      OUTBOX_WORKER_ENABLED: 'false',

      SMTP_SECURE: 'true',
    });

    expect(result.REGISTRATION_ENABLED).toBe(true);
    expect(result.OUTBOX_WORKER_ENABLED).toBe(false);
    expect(result.SMTP_SECURE).toBe(true);
  });

  it('rejects invalid boolean configuration', () => {
    expect(() =>
      validateEnvironment({
        ...validEnvironment,

        OUTBOX_WORKER_ENABLED: 'yes',
      }),
    ).toThrow('OUTBOX_WORKER_ENABLED must be true or false');
  });

  it('prevents registration from being enabled in production', () => {
    expect(() =>
      validateEnvironment({
        ...validEnvironment,

        NODE_ENV: 'production',

        REGISTRATION_ENABLED: 'true',
      }),
    ).toThrow(
      'Registration and email worker are not enabled for production yet',
    );
  });

  it('prevents the outbox worker from being enabled in production', () => {
    expect(() =>
      validateEnvironment({
        ...validEnvironment,

        NODE_ENV: 'production',

        REGISTRATION_ENABLED: 'false',

        OUTBOX_WORKER_ENABLED: 'true',
      }),
    ).toThrow(
      'Registration and email worker are not enabled for production yet',
    );
  });
});
