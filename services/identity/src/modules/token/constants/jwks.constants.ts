export const JWKS_POLICY = {
  endpoint: '/.well-known/jwks.json',

  maximumPublishedKeys: 5,

  httpCacheMaxAgeSeconds: 60,

  remoteCacheMaxAgeMs: 60_000,

  remoteCooldownDurationMs: 10_000,

  remoteTimeoutDurationMs: 3_000,
} as const;
