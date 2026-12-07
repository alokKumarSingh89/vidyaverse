# Identity Authorization Runbook

## Incident: Unauthorized administrative access

1. Disable predefined administrative mutation grants using the local CLI if investigating a development environment.
2. Identify the affected user and sessions.
3. Revoke compromised sessions using authorized operational procedures.
4. Inspect role assignments and security audit events.
5. Preserve relevant evidence.
6. Investigate the source of privilege escalation.
7. Restore permissions only after remediation and approval.

Disabling predefined grants does not remove every possible permission assignment.

## Incident: Redis unavailable

Symptoms:

- Administrative endpoints return HTTP 503.
- Administrative rate limiting cannot complete.

Actions:

1. Check Redis connectivity.
2. Check Redis memory utilization.
3. Check connection errors and timeouts.
4. Check service health and readiness.
5. Restore Redis availability.
6. Verify rate limiting before restoring normal traffic.

Do not bypass administrative rate limiting.

## Incident: PostgreSQL unavailable

Symptoms:

- Authorization resolution fails.
- Role management operations return HTTP 503.
- Security audit queries fail.

Actions:

1. Check database availability.
2. Check connection pool utilization.
3. Check transaction locks.
4. Check slow queries.
5. Check database storage and resource utilization.
6. Restore database availability.
7. Verify identity service readiness.

Do not authorize requests using stale permissions as a fallback.

## Incident: Role assignment fails

1. Verify the actor has a valid session.
2. Verify administrative role membership.
3. Verify the required permission.
4. Verify the target account is eligible.
5. Verify the requested role exists.
6. Check administrative rate limits.
7. Check transaction and database errors.

Role mutations must not partially commit.

## Incident: User JWT rejected after role change

This is expected when a role mutation revokes active sessions.

The user must authenticate again.

Do not reactivate revoked sessions.

## Incident: SUPER_ADMIN bootstrap rejected

1. Verify the environment is development.
2. Verify the database is the local identity database.
3. Verify the target account is active and verified.
4. Verify credentials exist.
5. Inspect existing SUPER_ADMIN assignments.
6. Inspect permanent bootstrap state.

Do not delete bootstrap state or disable protection triggers.

Production administrator recovery requires a separately approved procedure.

## Monitoring requirements

Monitor:

- Authorization failure rates.
- Administrative HTTP 401, 403, 429 and 503 responses.
- PostgreSQL transaction duration.
- Database connection pool saturation.
- Advisory lock contention.
- Redis availability and latency.
- Administrative role mutation frequency.
- Unexpected administrative permission changes.

Never log passwords, password hashes, access tokens, refresh tokens or private signing keys.

## Production readiness

This runbook documents current development behavior.

Production operator access, incident automation, alerting, privileged MFA and administrator recovery procedures remain pending.
