import { randomUUID } from 'node:crypto';

import {
  ForbiddenException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { IdentityClientService } from './identity-client.service.js';

const options = {
  issuer: 'urn:vidyaverse:identity:test',

  audience: 'vidyaverse-api',

  identityBaseUrl: 'https://identity.example.com',

  accessTokenTtlSeconds: 300,

  allowInsecureLoopback: false,
};

const token = {
  userId: randomUUID(),

  sessionId: randomUUID(),

  tokenId: randomUUID(),

  issuedAt: 1000,

  expiresAt: 1300,
};

const context = {
  userId: token.userId,

  sessionId: token.sessionId,

  permissions: ['curriculum.read'],
};

describe('IdentityClientService', () => {
  const fetchMock = vi.fn<typeof fetch>();

  const service = new IdentityClientService(options);

  beforeEach(() => {
    fetchMock.mockReset();

    vi.stubGlobal('fetch', fetchMock);

    fetchMock.mockImplementation(async () => Response.json(context));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('resolves authentication context', async () => {
    await expect(service.resolveAuthenticationContext('abc.def.ghi', token)).resolves.toEqual(
      context,
    );
  });

  it('sends the token only to the configured endpoint', async () => {
    await service.resolveAuthenticationContext('abc.def.ghi', token);

    expect(fetchMock).toHaveBeenCalledWith(
      new URL('https://identity.example.com/api/v1/users/me/authentication-context'),
      expect.objectContaining({
        method: 'GET',

        redirect: 'error',

        cache: 'no-store',

        headers: expect.objectContaining({
          Authorization: 'Bearer abc.def.ghi',
        }),

        signal: expect.any(AbortSignal),
      }),
    );
  });

  it.each([
    [401, UnauthorizedException],

    [403, ForbiddenException],

    [404, ServiceUnavailableException],

    [429, ServiceUnavailableException],

    [500, ServiceUnavailableException],

    [503, ServiceUnavailableException],
  ] as const)('handles Identity HTTP status %s', async (status, exception) => {
    fetchMock.mockResolvedValue(new Response(null, { status }));

    await expect(service.resolveAuthenticationContext('abc.def.ghi', token)).rejects.toBeInstanceOf(
      exception,
    );
  });

  it('fails closed on network errors', async () => {
    fetchMock.mockRejectedValue(new Error('Connection refused'));

    await expect(service.resolveAuthenticationContext('abc.def.ghi', token)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('rejects malformed JSON', async () => {
    fetchMock.mockResolvedValue(
      new Response('{invalid', {
        headers: {
          'content-type': 'application/json',
        },
      }),
    );

    await expect(service.resolveAuthenticationContext('abc.def.ghi', token)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('rejects an oversized response', async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        ...context,
        extra: 'a'.repeat(70000),
      }),
    );

    await expect(service.resolveAuthenticationContext('abc.def.ghi', token)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('rejects a mismatched session', async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        ...context,
        sessionId: randomUUID(),
      }),
    );

    await expect(service.resolveAuthenticationContext('abc.def.ghi', token)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('does not cache authorization responses', async () => {
    await service.resolveAuthenticationContext('abc.def.ghi', token);

    fetchMock.mockResolvedValue(
      Response.json({
        ...context,
        permissions: [],
      }),
    );

    const result = await service.resolveAuthenticationContext('abc.def.ghi', token);

    expect(fetchMock).toHaveBeenCalledTimes(2);

    expect(result.permissions).toEqual([]);
  });
});
