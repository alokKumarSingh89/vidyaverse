import { SESSION_POLICY } from '../../session/constants/session.constants.js';

export const REFRESH_TOKEN_POLICY = {
  randomBytes: 32,

  encodedTokenLength: 43,

  tokenHashLength: 64,

  hashAlgorithm: 'sha256',

  tokenEncoding: 'base64url',

  hashEncoding: 'hex',

  inactivityTimeoutMs: SESSION_POLICY.inactivityTimeoutMs,

  absoluteTimeoutMs: SESSION_POLICY.absoluteTimeoutMs,

  initialGeneration: 0,

  maximumGeneration: 2_147_483_647,
} as const;
