# Identity Password Management Runbook

## 1. Purpose

This document describes the operation, security controls, monitoring and incident recovery procedures for VidyaVerse Identity password management.

## 2. Supported endpoints

| Method | Endpoint                     | Authentication |
| ------ | ---------------------------- | -------------- |
| POST   | /api/v1/auth/change-password | Required       |
| POST   | /api/v1/auth/forgot-password | Public         |
| POST   | /api/v1/auth/reset-password  | Public         |

## 3. Password policy

- Minimum length: 15 Unicode code points.
- Maximum length: 128 Unicode code points.
- Malformed Unicode input is rejected.
- Password whitespace is preserved.
- Passwords are not silently normalized.
- Password reuse is rejected during password change and reset.
- Passwords are stored using Argon2id.

### Argon2id configuration

| Parameter   | Value     |
| ----------- | --------- |
| Memory cost | 19456 KiB |
| Time cost   | 2         |
| Parallelism | 1         |
| Hash length | 32 bytes  |

Hashing concurrency is bounded to protect application memory and CPU resources.

## 4. Password reset token policy

- Cryptographically secure 32-byte random token.
- Base64url encoding.
- SHA-256 token hash persisted in PostgreSQL.
- Token validity: 15 minutes.
- Tokens are bound to the credential version.
- Tokens are single-use.
- Existing valid reset tokens are preserved during repeated requests.
- Expired or credential-stale tokens can be replaced.
- Password changes invalidate outstanding reset tokens.

## 5. Rate limiting

| Operation                            | Limit                      |
| ------------------------------------ | -------------------------- |
| Forgot password per IP               | 5 requests per 15 minutes  |
| Forgot password account cooldown     | 1 request per minute       |
| Forgot password account hourly limit | 3 requests per hour        |
| Reset password per IP                | 10 requests per 15 minutes |
| Change password per IP               | 5 requests per 15 minutes  |

Redis provides distributed request limiting.

Database-level checks provide additional protection against excessive reset token issuance.

Redis failures must not silently disable rate limiting.

## 6. Transaction guarantees

Password reset token consumption, credential updates, outstanding reset token revocation and session revocation occur within a single PostgreSQL transaction.

Password hashing occurs outside the transaction.

Credential state is checked again after obtaining database locks.

If a required database operation fails, the transaction must roll back.

## 7. Session invalidation

Successful password change or reset revokes all active sessions belonging to the affected account.

Existing access tokens and refresh tokens must no longer authorize protected operations.

Users must authenticate again with their new password.

Refresh token family maintenance reconciles terminal session state.

## 8. Email delivery

Password reset email delivery uses the transactional outbox.

Event type:

`identity.password.reset.requested.v1`

Reset token payloads are encrypted using AES-256-GCM.

Published and permanently failed events have their sensitive payloads cleared.

Email delivery is at-least-once. Duplicate email delivery remains possible during worker failures or lease recovery.

## 9. Local development

Start infrastructure:

`pnpm infra:up`

Start Identity:

`pnpm --filter @vidyaverse/identity dev`

Local Mailpit interface:

`http://localhost:8025`

Local Identity API:

`http://localhost:3001/api/v1`

## 10. Maintenance

Development command:

`pnpm --filter @vidyaverse/identity maintenance:password-reset:dev`

Compiled application command:

`pnpm --filter @vidyaverse/identity maintenance:password-reset:run`

Maintenance must run with the intended database configuration.

Never run maintenance against an unverified database target.

## 11. Proposed AWS deployment

Deploy Identity API and background workers using ECS Fargate.

Use:

- Amazon RDS PostgreSQL.
- Amazon ElastiCache for Redis.
- AWS Secrets Manager.
- Amazon SES or another approved SMTP provider.
- Amazon CloudWatch.
- Amazon EventBridge Scheduler.

Schedule password reset maintenance using an independent ECS task.

Suggested initial maintenance interval: 15 minutes.

Production scheduling, secrets configuration, network access and alarms must be implemented and validated before production enablement.

## 12. Proposed monitoring

| Metric                              | Initial investigation threshold   |
| ----------------------------------- | --------------------------------- |
| Identity HTTP 5xx                   | Above 1% for 5 minutes            |
| Password recovery HTTP 429          | Sustained increase above baseline |
| Password hashing capacity rejection | Sustained nonzero rate            |
| Database connection failures        | Repeated failures                 |
| Redis connection failures           | Repeated failures                 |
| Failed password reset outbox events | Any sustained increase            |
| Outbox processing delay             | Above 2 minutes                   |
| Maintenance task failure            | Any failed scheduled execution    |

Thresholds are initial operational recommendations, not currently provisioned alarms.

## 13. Incident procedures

### Password reset email not received

1. Confirm the API is healthy.
2. Check PostgreSQL and Redis connectivity.
3. Check outbox worker status.
4. Inspect sanitized outbox failure codes.
5. Verify SMTP configuration.
6. Check whether the token has expired or become obsolete.
7. Restore the failing dependency.
8. Request a new reset link after the applicable cooldown and token expiration.

### Database unavailable

1. Investigate RDS connectivity and resource utilization.
2. Inspect database connection pool saturation.
3. Confirm network and security group configuration.
4. Restore database availability.
5. Verify readiness endpoints.
6. Confirm failed transactions did not partially update credentials.

### Redis unavailable

1. Investigate Redis connectivity.
2. Verify memory utilization and connection limits.
3. Restore Redis availability.
4. Confirm rate limiting is operational.
5. Do not bypass rate limiting as a recovery shortcut.

### Suspected token exposure

1. Revoke affected outstanding reset tokens.
2. Revoke affected user sessions where appropriate.
3. Investigate application logs and email delivery systems.
4. Assess encryption key exposure.
5. Rotate compromised secrets through an approved operational procedure.
6. Require affected users to authenticate again.

## 14. Sensitive information

Never log:

- Plaintext passwords.
- Raw password reset tokens.
- Access tokens.
- Refresh tokens.
- SMTP credentials.
- Outbox encryption keys.
- Full password reset URLs.

## 15. Known limitations

- Account enumeration through response timing has not been fully eliminated.
- Distributed IP-based rate limiting requires trusted proxy configuration.
- Account rate limits can temporarily restrict legitimate recovery requests.
- Email delivery is not exactly-once.
- Frontend password recovery and BFF integration are separate work.
- Production secret management and encryption key rotation require further implementation.
- AWS infrastructure, dashboards and alarms require deployment validation.
- Existing malformed Unicode passwords may require account recovery after stricter validation is enabled.
