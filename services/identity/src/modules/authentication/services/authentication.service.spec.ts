import { randomUUID } from 'node:crypto';

import {
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import { Test, type TestingModule } from '@nestjs/testing';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SessionService } from '../../session/services/session.service.js';

import { InvalidAccessTokenError } from '../../token/errors/invalid-access-token.error.js';

import { AccessTokenService } from '../../token/services/access-token.service.js';

import { AuthenticationService } from './authentication.service.js';

describe('AuthenticationService', () => {
  let moduleRef: TestingModule;

  let service: AuthenticationService;

  const verify = vi.fn();

  const requireActiveSession = vi.fn();

  const principal = {
    userId: randomUUID(),

    sessionId: randomUUID(),

    tokenId: randomUUID(),
  };

  const token = 'header.payload.signature';

  beforeEach(async () => {
    verify.mockReset();

    requireActiveSession.mockReset();

    verify.mockResolvedValue(principal);

    requireActiveSession.mockResolvedValue({
      id: principal.sessionId,
    });

    moduleRef = await Test.createTestingModule({
      providers: [
        AuthenticationService,

        {
          provide: AccessTokenService,

          useValue: {
            verify,
          },
        },

        {
          provide: SessionService,

          useValue: {
            requireActiveSession,
          },
        },
      ],
    }).compile();

    service = moduleRef.get(AuthenticationService);
  });

  afterEach(async () => {
    vi.restoreAllMocks();

    await moduleRef?.close();
  });

  it('returns the authenticated principal', async () => {
    await expect(service.authenticate(token)).resolves.toEqual(principal);
  });

  it('passes the access token to the verifier', async () => {
    await service.authenticate(token);

    expect(verify).toHaveBeenCalledExactlyOnceWith(token);
  });

  it('validates the session using verified claims', async () => {
    await service.authenticate(token);

    expect(requireActiveSession).toHaveBeenCalledExactlyOnceWith({
      userId: principal.userId,

      sessionId: principal.sessionId,
    });
  });

  it('verifies the JWT before validating the session', async () => {
    await service.authenticate(token);

    expect(verify.mock.invocationCallOrder[0]).toBeLessThan(
      requireActiveSession.mock.invocationCallOrder[0]!,
    );
  });

  it('rejects invalid access tokens', async () => {
    verify.mockRejectedValue(new InvalidAccessTokenError());

    await expect(service.authenticate(token)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('does not query sessions for invalid tokens', async () => {
    verify.mockRejectedValue(new InvalidAccessTokenError());

    await expect(service.authenticate(token)).rejects.toThrow(
      UnauthorizedException,
    );

    expect(requireActiveSession).not.toHaveBeenCalled();
  });

  it('rejects an inactive or revoked session', async () => {
    requireActiveSession.mockRejectedValue(new UnauthorizedException());

    await expect(service.authenticate(token)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('fails closed when token verification is unavailable', async () => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});

    verify.mockRejectedValue(new Error('Signing provider unavailable'));

    await expect(service.authenticate(token)).rejects.toThrow(
      ServiceUnavailableException,
    );

    expect(requireActiveSession).not.toHaveBeenCalled();
  });

  it('fails closed when the database is unavailable', async () => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});

    requireActiveSession.mockRejectedValue(new Error('Database unavailable'));

    await expect(service.authenticate(token)).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it('does not expose internal dependency errors', async () => {
    const logger = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => {});

    requireActiveSession.mockRejectedValue(
      new Error('Sensitive database connection details'),
    );

    await expect(service.authenticate(token)).rejects.toThrow(
      'Authentication temporarily unavailable',
    );

    expect(logger).toHaveBeenCalledExactlyOnceWith(
      'SESSION_VALIDATION_UNAVAILABLE',
    );
  });

  it('does not log the access token', async () => {
    const logger = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => {});

    verify.mockRejectedValue(new Error(token));

    await expect(service.authenticate(token)).rejects.toThrow(
      ServiceUnavailableException,
    );

    expect(logger).toHaveBeenCalledExactlyOnceWith(
      'ACCESS_TOKEN_VERIFICATION_UNAVAILABLE',
    );
  });
});
