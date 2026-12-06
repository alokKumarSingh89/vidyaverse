import { randomUUID } from 'node:crypto';

import { UnauthorizedException } from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { AccessTokenService } from '../../token/services/access-token.service.js';

import type { RefreshTokenRotationService } from '../../refresh-token/services/refresh-token-rotation.service.js';

import type { RotatedRefreshToken } from '../../refresh-token/types/refresh-token.types.js';

import { InvalidRefreshTokenError } from '../../refresh-token/errors/invalid-refresh-token.error.js';

import { generateRefreshToken } from '../../refresh-token/utils/refresh-token.util.js';

import { RefreshService } from './refresh.service.js';

describe('RefreshService', () => {
  const rotateAndExecute = vi.fn();

  const issue = vi.fn();

  const input = {
    refreshToken: generateRefreshToken().token,
  };

  const rotated: RotatedRefreshToken = {
    userId: randomUUID(),

    sessionId: randomUUID(),

    refreshToken: generateRefreshToken().token,

    expiresAt: new Date(Date.now() + 60_000),
  };

  let service: RefreshService;

  beforeEach(() => {
    vi.resetAllMocks();

    rotateAndExecute.mockImplementation(
      async (
        _input: typeof input,

        operation: (result: RotatedRefreshToken) => Promise<unknown>,
      ) => operation(rotated),
    );

    issue.mockResolvedValue({
      accessToken: 'new-access-token',

      tokenType: 'Bearer',

      expiresIn: 300,
    });

    service = new RefreshService(
      {
        rotateAndExecute,
      } as unknown as RefreshTokenRotationService,

      {
        issue,
      } as unknown as AccessTokenService,
    );
  });

  it('returns new access and refresh tokens', async () => {
    await expect(service.refresh(input)).resolves.toEqual({
      accessToken: 'new-access-token',

      tokenType: 'Bearer',

      expiresIn: 300,

      refreshToken: rotated.refreshToken,

      refreshTokenExpiresAt: rotated.expiresAt.toISOString(),
    });
  });

  it('signs the access token for the existing session', async () => {
    await service.refresh(input);

    expect(issue).toHaveBeenCalledWith({
      userId: rotated.userId,

      sessionId: rotated.sessionId,
    });
  });

  it('uses transactional rotation', async () => {
    await service.refresh(input);

    expect(rotateAndExecute).toHaveBeenCalledWith(input, expect.any(Function));
  });

  it('maps invalid refresh tokens to unauthorized', async () => {
    rotateAndExecute.mockRejectedValue(new InvalidRefreshTokenError());

    await expect(service.refresh(input)).rejects.toThrow(UnauthorizedException);

    expect(issue).not.toHaveBeenCalled();
  });

  it('propagates signing failures', async () => {
    issue.mockRejectedValue(new Error('Signing unavailable'));

    await expect(service.refresh(input)).rejects.toThrow('Signing unavailable');
  });

  it('propagates database failures', async () => {
    rotateAndExecute.mockRejectedValue(new Error('Database unavailable'));

    await expect(service.refresh(input)).rejects.toThrow(
      'Database unavailable',
    );
  });

  it('does not return the previous refresh token', async () => {
    const result = await service.refresh(input);

    expect(result.refreshToken).not.toBe(input.refreshToken);
  });
});
