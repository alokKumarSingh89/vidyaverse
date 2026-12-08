# Admin Session Lifecycle

## Architecture

The Admin BFF stores access and refresh tokens in Redis.

The browser receives an opaque, randomly generated session
identifier through an HttpOnly cookie.

## Security controls

- AES-256-GCM encryption for stored session credentials.
- Session identifier bound to encrypted data.
- Strict SameSite cookies.
- Secure cookies in production.
- Persistent browser device identifier.
- Exact-origin validation for authentication mutations.
- Live Identity authorization checks.
- Redis compare-and-set session updates.
- Distributed refresh ownership.
- Old refresh token invalidated locally before rotation.
- No automatic retry of an ambiguously consumed refresh token.
- Maximum BFF session lifetime of eight hours.
- No additional default permissions.

## Failure handling

Redis unavailability prevents protected session resolution.

Ambiguous refresh failures require reauthentication rather than
replaying a potentially consumed refresh token.

## Operational requirements

Production Redis requires TLS, restricted network access,
authentication and managed secret storage.

Encryption-key replacement invalidates existing encrypted sessions.
A versioned key-rotation strategy remains future work.

## Testing

Unit tests cover token validation, session policy and encryption.

Redis integration tests cover persistence, TTL, stale writes,
concurrent refresh ownership and session deletion.

Browser tests cover login, cookies, logout and anonymous access.

## Remaining work

- Dedicated CI browser test environment.
- Full BFF refresh concurrency and outage integration coverage.
- Crash recovery and distributed Redis failover validation.
- Stronger upstream revocation guarantees for ambiguous failures.
- Encryption-key rotation.
