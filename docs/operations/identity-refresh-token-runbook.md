# Identity Refresh Token Maintenance Runbook

## Purpose

Synchronize refresh token families with terminal session
states and remove historical refresh token records after
the configured retention period.

## Security policy

- Refresh tokens contain 256 bits of random material.
- Only SHA-256 token hashes are persisted.
- Each session owns at most one refresh token family.
- Each family has at most one current refresh token.
- Refresh tokens are single-use.
- Reusing a consumed token compromises its active family.
- Compromise revokes the associated session.
- Consumed tokens must remain available for replay
  detection while their family is active.

## Expiration policy

- Session inactivity timeout: 7 days.
- Session absolute timeout: 30 days.
- Refresh token expiration cannot exceed session
  or family expiration.
- Terminal refresh token family retention: 30 days.

## Maintenance execution order

1. Run session expiration maintenance.
2. Run refresh token maintenance.

## Local execution

From the repository root:

pnpm --filter @vidyaverse/identity maintenance:dev

pnpm --filter @vidyaverse/identity maintenance:refresh-token:dev

## Compiled execution

pnpm --filter @vidyaverse/identity maintenance:run

pnpm --filter @vidyaverse/identity maintenance:refresh-token:run

## Proposed AWS deployment

Use EventBridge Scheduler and ECS Fargate scheduled tasks.

Schedule the maintenance workflow every 15 minutes.

Run session expiration before refresh token maintenance.

Use the existing Identity database and a restricted
database role.

Do not expose an HTTP maintenance endpoint.

## Default processing limits

- Batch size: 100 families per operation.
- Maximum batches: 20.
- Target runtime: 30 seconds.
- Transaction timeout: 10 seconds.
- Transaction acquisition timeout: 5 seconds.

The runtime limit is checked between batches and is
not a hard cancellation deadline.

## Monitoring

Monitor the following structured log events:

- REFRESH_TOKEN_MAINTENANCE_COMPLETED
- REFRESH_TOKEN_MAINTENANCE_FAILED
- REFRESH_TOKEN_MAINTENANCE_SHUTDOWN_FAILED
- REFRESH_TOKEN_REUSE_DETECTED

Monitor:

- Maintenance task exit code.
- Maintenance task duration.
- Synchronized family count.
- Revoked token count.
- Deleted family count.
- Repeated batch-limit or time-limit termination.
- Database CPU and connection utilization.
- Database lock waits.
- Refresh token reuse detection frequency.

## Exit codes

- 0: Maintenance completed or reached a processing limit.
- 1: Maintenance failed.
- 2: Maintenance was interrupted.

## Incident handling

Never log plaintext access tokens or refresh tokens.

Do not manually delete consumed refresh tokens from
active families.

Do not reactivate revoked or compromised families.

If maintenance fails, inspect database connectivity,
transaction timeouts and database lock contention.

Maintenance operations can be retried.

Session eligibility is checked during every refresh
request. A maintenance delay does not reactivate a
revoked session.

## Retention

Only terminal families are eligible for deletion.

Deleting a terminal family cascades to its refresh tokens.

The associated session is retained.

The retention period is an initial engineering policy
and requires privacy and compliance review before
production deployment.

## Current limitations

AWS scheduling and CloudWatch alarms are not deployed.

Maintenance synchronization is eventually consistent.

A family deletion can cascade to multiple token records,
so the family batch limit is not a strict row deletion
limit.

The service does not provide a durable security audit
event store.
