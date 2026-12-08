import { randomUUID } from 'node:crypto';

import {
  ForbiddenException,
  ServiceUnavailableException,
  UnauthorizedException,
  type ExecutionContext,
} from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CurriculumAuthenticationGuard } from './curriculum-authentication.guard.js';

import type { AuthenticationService } from '../services/authentication.service.js';

import type { AuthenticatedPrincipal } from '../../authorization/types/authenticated-principal.types.js';

const accessToken = 'abc.def.ghi';

const principal: AuthenticatedPrincipal = Object.freeze({
  userId: randomUUID(),

  sessionId: randomUUID(),

  permissions: Object.freeze(['curriculum.read']),
});

interface MockRequest {
  rawHeaders: string[];

  headers: {
    authorization?: unknown;
  };

  principal?: AuthenticatedPrincipal;
}

function createContext(authorization: unknown = `Bearer ${accessToken}`, rawHeaders?: string[]) {
  const request: MockRequest = {
    rawHeaders: rawHeaders ?? ['Authorization', String(authorization)],

    headers: {
      authorization,
    },
  };

  const response = {
    setHeader: vi.fn(),
  };

  const context = {
    switchToHttp: () => ({
      getRequest: () => request,

      getResponse: () => response,
    }),
  } as unknown as ExecutionContext;

  return {
    context,
    request,
    response,
  };
}

describe('CurriculumAuthenticationGuard', () => {
  const authenticate = vi.fn<AuthenticationService['authenticate']>();

  const authentication = {
    authenticate,
  } as unknown as AuthenticationService;

  const guard = new CurriculumAuthenticationGuard(authentication);

  beforeEach(() => {
    authenticate.mockReset();

    authenticate.mockResolvedValue(principal);
  });

  it('allows a successfully authenticated request', async () => {
    const { context } = createContext();

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('passes the extracted token to AuthenticationService', async () => {
    const { context } = createContext();

    await guard.canActivate(context);

    expect(authenticate).toHaveBeenCalledExactlyOnceWith(accessToken);
  });

  it('attaches the verified principal to the request', async () => {
    const { context, request } = createContext();

    await guard.canActivate(context);

    expect(request.principal).toBe(principal);
  });

  it('accepts a case-insensitive bearer scheme', async () => {
    const { context } = createContext(`bearer ${accessToken}`);

    await expect(guard.canActivate(context)).resolves.toBe(true);

    expect(authenticate).toHaveBeenCalledWith(accessToken);
  });

  it('replaces a previously attached principal', async () => {
    const { context, request } = createContext();

    request.principal = {
      userId: randomUUID(),

      sessionId: randomUUID(),

      permissions: ['curriculum.publish'],
    };

    await guard.canActivate(context);

    expect(request.principal).toBe(principal);

    expect(request.principal.permissions).not.toContain('curriculum.publish');
  });

  it('rejects a missing authorization header', async () => {
    const { context, request } = createContext();

    delete request.headers.authorization;

    request.rawHeaders = [];

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);

    expect(authenticate).not.toHaveBeenCalled();

    expect(request.principal).toBeUndefined();
  });

  it.each([
    '',
    'Basic abc.def.ghi',
    'Bearer',
    'Bearer invalid-token',
    'Bearer abc.def',
    'Bearer abc.def.ghi ',
    'Bearer abc.def.ghi\n',
    'Bearer abc.def.ghi, Bearer xyz.def.ghi',
    ['Bearer abc.def.ghi'],
    null,
    123,
  ])('rejects invalid authorization: %j', async (value) => {
    const { context, request } = createContext(value);

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);

    expect(authenticate).not.toHaveBeenCalled();

    expect(request.principal).toBeUndefined();
  });

  it('rejects duplicate authorization headers', async () => {
    const { context } = createContext(`Bearer ${accessToken}`, [
      'Authorization',
      `Bearer ${accessToken}`,

      'authorization',
      'Bearer xyz.def.ghi',
    ]);

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);

    expect(authenticate).not.toHaveBeenCalled();
  });

  it('rejects oversized access tokens', async () => {
    const { context } = createContext(`Bearer ${'a'.repeat(8193)}.def.ghi`);

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);

    expect(authenticate).not.toHaveBeenCalled();
  });

  it('rejects a revoked session', async () => {
    authenticate.mockRejectedValue(new UnauthorizedException());

    const { context, request } = createContext();

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);

    expect(request.principal).toBeUndefined();
  });

  it('rejects an ineligible account', async () => {
    authenticate.mockRejectedValue(new ForbiddenException());

    const { context, request } = createContext();

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(ForbiddenException);

    expect(request.principal).toBeUndefined();
  });

  it('fails closed when Identity is unavailable', async () => {
    authenticate.mockRejectedValue(new ServiceUnavailableException());

    const { context, request } = createContext();

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(ServiceUnavailableException);

    expect(request.principal).toBeUndefined();
  });

  it('removes an existing principal when authentication fails', async () => {
    authenticate.mockRejectedValue(new UnauthorizedException());

    const { context, request } = createContext();

    request.principal = principal;

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);

    expect(request.principal).toBeUndefined();
  });

  it('sets WWW-Authenticate for missing credentials', async () => {
    const { context, response } = createContext('');

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);

    expect(response.setHeader).toHaveBeenCalledWith(
      'WWW-Authenticate',

      'Bearer realm="vidyaverse"',
    );
  });

  it('sets WWW-Authenticate for rejected credentials', async () => {
    authenticate.mockRejectedValue(new UnauthorizedException());

    const { context, response } = createContext();

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);

    expect(response.setHeader).toHaveBeenCalledWith(
      'WWW-Authenticate',

      'Bearer realm="vidyaverse"',
    );
  });

  it('does not set WWW-Authenticate for forbidden accounts', async () => {
    authenticate.mockRejectedValue(new ForbiddenException());

    const { context, response } = createContext();

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(ForbiddenException);

    expect(response.setHeader).not.toHaveBeenCalled();
  });

  it('does not set WWW-Authenticate during Identity outages', async () => {
    authenticate.mockRejectedValue(new ServiceUnavailableException());

    const { context, response } = createContext();

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(ServiceUnavailableException);

    expect(response.setHeader).not.toHaveBeenCalled();
  });

  it('does not set WWW-Authenticate after successful authentication', async () => {
    const { context, response } = createContext();

    await guard.canActivate(context);

    expect(response.setHeader).not.toHaveBeenCalled();
  });

  it('authenticates every request independently', async () => {
    const first = createContext();

    const second = createContext('Bearer xyz.def.ghi');

    await guard.canActivate(first.context);

    authenticate.mockResolvedValue({
      ...principal,

      permissions: [],
    });

    await guard.canActivate(second.context);

    expect(authenticate).toHaveBeenCalledTimes(2);

    expect(first.request.principal?.permissions).toEqual(['curriculum.read']);

    expect(second.request.principal?.permissions).toEqual([]);
  });
});
