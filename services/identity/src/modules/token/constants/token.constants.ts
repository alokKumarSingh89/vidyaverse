import { SESSION_POLICY } from '../../session/constants/session.constants.js';

export const TOKEN_POLICY = {
  algorithm: 'RS256',

  accessTokenType: 'at+jwt',

  rsaModulusLength: 2048,

  minimumRsaModulusLength: 2048,

  accessTokenTtlSeconds: SESSION_POLICY.accessTokenTtlSeconds,

  clockToleranceSeconds: 5,

  maximumTokenLength: 8192,

  keyIdMaximumLength: 128,

  maximumIssuerLength: 512,

  maximumAudienceLength: 128,
} as const;

export type TokenAlgorithm = typeof TOKEN_POLICY.algorithm;
