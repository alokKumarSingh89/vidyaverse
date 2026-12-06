import { Test } from '@nestjs/testing';

import type { TestingModule } from '@nestjs/testing';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { InvalidRefreshTokenError } from '../errors/invalid-refresh-token.error.js';

import { RefreshTokenGeneratorService } from './refresh-token-generator.service.js';

describe('RefreshTokenGeneratorService', () => {
  let moduleRef: TestingModule;

  let service: RefreshTokenGeneratorService;

  beforeEach(async () => {
    moduleRef = await Test.createTestingModule({
      providers: [RefreshTokenGeneratorService],
    }).compile();

    service = moduleRef.get(RefreshTokenGeneratorService);
  });

  afterEach(async () => {
    await moduleRef?.close();
  });

  it('generates refresh token material', () => {
    const result = service.generate();

    expect(result.token).toHaveLength(43);

    expect(result.tokenHash).toHaveLength(64);
  });

  it('hashes generated tokens consistently', () => {
    const result = service.generate();

    expect(service.hash(result.token)).toBe(result.tokenHash);
  });

  it('validates generated tokens', () => {
    expect(service.isValid(service.generate().token)).toBe(true);
  });

  it('rejects invalid tokens', () => {
    expect(service.isValid('invalid')).toBe(false);
  });

  it('rejects hashing invalid tokens', () => {
    expect(() => service.hash('invalid')).toThrow(InvalidRefreshTokenError);
  });

  it('increments token generations', () => {
    expect(service.nextGeneration(0)).toBe(1);
  });

  it('calculates bounded expiration', () => {
    const now = new Date();

    const expiresAt = new Date(now.getTime() + 60_000);

    expect(
      service.calculateExpiration({
        now,

        sessionExpiresAt: expiresAt,

        sessionAbsoluteExpiresAt: expiresAt,

        familyExpiresAt: expiresAt,
      }),
    ).toEqual(expiresAt);
  });
});
