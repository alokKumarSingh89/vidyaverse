import { describe, expect, it } from 'vitest';

import { ConfigService } from '@nestjs/config';

import { VerificationTokenService } from './verification-token.service.js';

describe('VerificationTokenService', () => {
  const config = new ConfigService({
    EMAIL_VERIFICATION_TTL_MINUTES: 30,
  });

  const service = new VerificationTokenService(config);

  it('generates a URL-safe token', () => {
    const token = service.generate();

    expect(token.rawToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('generates a SHA-256 hash', () => {
    const token = service.generate();

    expect(token.tokenHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it('generates different random tokens', () => {
    expect(service.generate().rawToken).not.toBe(service.generate().rawToken);
  });

  it('generates deterministic hashes', () => {
    const token = service.generate();

    expect(service.hash(token.rawToken)).toBe(token.tokenHash);
  });

  it('sets the correct expiration', () => {
    const before = Date.now();

    const token = service.generate();

    const after = Date.now();

    expect(token.expiresAt.getTime()).toBeGreaterThanOrEqual(
      before + 30 * 60 * 1000,
    );

    expect(token.expiresAt.getTime()).toBeLessThanOrEqual(
      after + 30 * 60 * 1000,
    );
  });
});
