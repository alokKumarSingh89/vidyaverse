import type { AUTHORIZATION_MATCH_MODE } from '../constants/authorization.constants.js';

export type AuthorizationMatchMode =
  (typeof AUTHORIZATION_MATCH_MODE)[keyof typeof AUTHORIZATION_MATCH_MODE];

export interface AuthorizationRequirement<TValue extends string = string> {
  readonly values: readonly TValue[];

  readonly mode: AuthorizationMatchMode;
}

export interface AuthorizationSnapshot {
  readonly userId: string;

  readonly roles: readonly string[];

  readonly permissions: readonly string[];
}

export interface AuthorizationPolicy {
  readonly roles?: AuthorizationRequirement;

  readonly permissions?: AuthorizationRequirement;
}

export interface AuthenticationContext {
  readonly userId: string;

  readonly sessionId: string;

  readonly permissions: readonly string[];
}
