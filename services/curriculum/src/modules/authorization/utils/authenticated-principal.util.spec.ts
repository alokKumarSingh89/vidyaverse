import { randomUUID } from 'node:crypto';

import { UnauthorizedException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import type { AuthenticatedRequest } from '../types/authenticated-principal.types.js';

import { requireAuthenticatedPrincipal } from './authenticated-principal.util.js';

describe('requireAuthenticatedPrincipal', () => {
  const principal = {
    userId: randomUUID(),
    sessionId: randomUUID(),
    permissions: ['curriculum:read'],
  };

  it('returns a valid principal', () => {
    expect(
      requireAuthenticatedPrincipal({
        principal,
      }),
    ).toEqual(principal);
  });

  it('rejects missing authentication', () => {
    expect(() => requireAuthenticatedPrincipal({})).toThrow(UnauthorizedException);
  });

  it.each([
    null,
    {},
    {
      ...principal,
      userId: 'invalid',
    },
    {
      ...principal,
      sessionId: 'invalid',
    },
    {
      ...principal,
      permissions: undefined,
    },
    {
      ...principal,
      permissions: 'curriculum:publish',
    },
    {
      ...principal,
      permissions: [123],
    },
    {
      ...principal,
      permissions: [''],
    },
  ])('rejects malformed principals: %j', (value) => {
    const request = {
      principal: value,
    } as unknown as AuthenticatedRequest;

    expect(() => requireAuthenticatedPrincipal(request)).toThrow(UnauthorizedException);
  });

  it('accepts authenticated users without permissions', () => {
    const result = requireAuthenticatedPrincipal({
      principal: {
        ...principal,
        permissions: [],
      },
    });

    expect(result.permissions).toEqual([]);
  });

  it('does not trust actor identifiers in request bodies', () => {
    const request = {
      body: {
        actorUserId: principal.userId,
        permissions: ['curriculum:publish'],
      },
    } as unknown as AuthenticatedRequest;

    expect(() => requireAuthenticatedPrincipal(request)).toThrow(UnauthorizedException);
  });

  it('does not trust identity headers directly', () => {
    const request = {
      headers: {
        'x-user-id': principal.userId,
        'x-session-id': principal.sessionId,
        'x-permissions': 'curriculum:publish',
      },
    } as unknown as AuthenticatedRequest;

    expect(() => requireAuthenticatedPrincipal(request)).toThrow(UnauthorizedException);
  });
});
