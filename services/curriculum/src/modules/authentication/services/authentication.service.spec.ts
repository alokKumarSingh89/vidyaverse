import { randomUUID } from 'node:crypto';

import { UnauthorizedException, ServiceUnavailableException } from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthenticationService } from './authentication.service.js';

import type { AccessTokenVerificationService } from './access-token-verification.service.js';

import type { IdentityClientService } from './identity-client.service.js';

const token = {
  userId: randomUUID(),

  sessionId: randomUUID(),

  tokenId: randomUUID(),

  issuedAt: 1000,

  expiresAt: 1300,
};

const principal = {
  userId: token.userId,

  sessionId: token.sessionId,

  permissions: ['curriculum.read'],
};

describe('AuthenticationService', () => {
  const verify = vi.fn();

  const resolveAuthenticationContext = vi.fn();

  const service = new AuthenticationService(
    { verify } as unknown as AccessTokenVerificationService,

    {
      resolveAuthenticationContext,
    } as unknown as IdentityClientService,
  );

  beforeEach(() => {
    vi.resetAllMocks();

    verify.mockResolvedValue(token);

    resolveAuthenticationContext.mockResolvedValue(principal);
  });

  it('returns an authenticated principal', async () => {
    await expect(service.authenticate('abc.def.ghi')).resolves.toEqual(principal);
  });

  it('verifies the token before contacting Identity', async () => {
    await service.authenticate('abc.def.ghi');

    expect(verify).toHaveBeenCalledWith('abc.def.ghi');

    expect(resolveAuthenticationContext).toHaveBeenCalledWith('abc.def.ghi', token);

    expect(verify.mock.invocationCallOrder[0]).toBeLessThan(
      resolveAuthenticationContext.mock.invocationCallOrder[0]!,
    );
  });

  it('does not contact Identity for an invalid token', async () => {
    verify.mockRejectedValue(new UnauthorizedException());

    await expect(service.authenticate('invalid')).rejects.toBeInstanceOf(UnauthorizedException);

    expect(resolveAuthenticationContext).not.toHaveBeenCalled();
  });

  it('rejects revoked sessions', async () => {
    resolveAuthenticationContext.mockRejectedValue(new UnauthorizedException());

    await expect(service.authenticate('abc.def.ghi')).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('fails closed when Identity is unavailable', async () => {
    resolveAuthenticationContext.mockRejectedValue(new ServiceUnavailableException());

    await expect(service.authenticate('abc.def.ghi')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
