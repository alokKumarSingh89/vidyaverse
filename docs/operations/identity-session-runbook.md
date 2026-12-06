# Identity Session Management Runbook

## Purpose

This document defines operational procedures for
VidyaVerse identity devices and sessions.

## Session policy

- Access token lifetime: 5 minutes (planned).
- Session inactivity timeout: 7 days.
- Absolute session lifetime: 30 days.
- Renewal occurs during successful refresh token
  rotation once refresh authentication is implemented.

## Security invariants

- Sessions must belong to the authenticated user.
- Devices must belong to the same user.
- Revoked devices cannot create or renew sessions.
- Suspended accounts cannot use active sessions.
- Expired sessions cannot be renewed.
- Renewal cannot exceed absolute expiration.
- Revoked sessions cannot become active again.

Session validation must enforce expiration timestamps
independently of maintenance processing.

## Database concurrency

The application lock ordering is:

User -> Device -> Session -> Token family (future)

Operations must not acquire these locks in reverse order.

Expiration maintenance locks session rows only and
does not subsequently acquire user or device locks.

## Maintenance execution

Build the identity application.

Execute the standalone maintenance entry point:

    node dist/maintenance.js

Default configuration:

- Batch size: 100.
- Maximum batches: 20.
- Runtime budget: 30 seconds.
- Maximum records per default invocation: 2000.

The runtime budget is cooperative and does not forcibly
cancel database queries.

## Exit codes

- 0: Successful execution.
- 1: Execution or shutdown failure.
- 2: Interrupted execution.

A successful execution may stop because the batch limit
or runtime budget was reached.

A short batch does not guarantee the backlog is empty.

## Monitoring

Proposed application metrics:

- Session validation latency.
- Session validation infrastructure failures.
- Session renewal latency.
- Session renewal infrastructure failures.
- Session revocation failures.
- Expiration backlog.
- Oldest unprocessed expiration age.
- Maintenance execution duration.
- Maintenance processed session count.
- Maintenance failed invocation count.

## Incident: Maintenance task fails

1. Inspect sanitized application logs.
2. Inspect ECS task stop reason and container exit code.
3. Verify database connectivity.
4. Check Secrets Manager configuration.
5. Check RDS connection utilization.
6. Check database lock contention.
7. Verify the deployed migration version.
8. Retry the bounded maintenance operation.
9. Confirm backlog reduction.

Do not manually reactivate expired or revoked sessions.

## Incident: Expired session backlog increases

Check the expiration arrival rate, processing rate,
database capacity and maintenance invocation failures.

Increase processing capacity only after confirming
sufficient database resources.

## Incident: Session validation latency increases

Check:

- RDS CPU and memory.
- Database connection pool utilization.
- Slow database queries.
- Lock contention.
- ECS task count.
- Network latency.
- Application event-loop delay.

Do not bypass session validation to improve latency.

## Incident: Database unavailable

Protected operations requiring session validation
must fail closed.

Do not accept requests solely because a JWT signature
is valid when authoritative session validation is required.

Maintenance execution should fail with a nonzero exit code.

## Privacy and logging

Never log:

- Passwords.
- Raw access tokens.
- Raw refresh tokens.
- Database connection strings.
- Session identifiers in general application logs.
- User identifiers as metric dimensions.

Use sanitized error codes and bounded-cardinality
metric dimensions.

## Deployment

Proposed production architecture:

- ECS Fargate HTTP service.
- Standalone maintenance task.
- EventBridge Scheduler.
- Private RDS PostgreSQL.
- Secrets Manager.
- CloudWatch Logs and alarms.

Verify task completion independently of successful
scheduler invocation.

## Current limitations

- JWT authentication is not yet implemented.
- Refresh token rotation is not yet implemented.
- Public login and logout endpoints are pending.
- Dedicated maintenance configuration validation
  remains pending.
- Historical session retention and deletion are pending.
- AWS infrastructure and monitoring are not deployed.
- Process-level shutdown requires deployment testing.
- Session maintenance does not delete historical records.

## Incident closure

Before closing an incident:

- Confirm normal application operation.
- Confirm maintenance task completion.
- Confirm database health.
- Confirm backlog is within operational limits.
- Record the root cause.
- Add regression tests where appropriate.
- Update this runbook.
