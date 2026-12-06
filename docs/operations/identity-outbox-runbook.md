# Identity Outbox — Operational Runbook

## 1. Purpose

This document describes the monitoring, troubleshooting and recovery procedures for the VidyaVerse Identity transactional outbox.

## 2. Architecture

The Identity service stores verification events in PostgreSQL within the same transaction as the associated business operation.

Background workers claim eligible events using PostgreSQL `FOR UPDATE SKIP LOCKED`.

Processing reliability mechanisms include:

- Atomic event claiming.
- Unique processing ownership identifiers.
- Expiring processing leases.
- Lease renewal through heartbeats.
- Exponential retry backoff with equal jitter.
- Permanent and transient failure classification.
- Ownership-safe finalization.
- Encrypted verification payloads.
- Terminal payload removal.

## 3. Processing policy

| Configuration               | Value                     |
| --------------------------- | ------------------------- |
| Maximum processing attempts | 5                         |
| Processing lease            | 120 seconds               |
| Initial retry delay         | 5 seconds before jitter   |
| Maximum retry delay         | 300 seconds before jitter |
| Default polling interval    | 2 seconds                 |

The application configuration and source constants remain authoritative.

## 4. Event states

- PENDING: Waiting for an eligible processing attempt.
- PROCESSING: Claimed by a worker with a processing lease.
- PUBLISHED: Successfully completed or determined to be obsolete.
- FAILED: Permanently failed or processing attempts exhausted.

PUBLISHED does not guarantee that an email reached the recipient's inbox.

## 5. Incident investigation

When verification emails are delayed or unavailable:

1. Check Identity API health.
2. Check ECS task health and recent deployments.
3. Check PostgreSQL connectivity and connection utilization.
4. Inspect pending events and oldest eligible event age.
5. Inspect expired processing leases.
6. Review sanitized outbox failure codes.
7. Check SMTP provider availability and credentials.
8. Determine whether the problem is capacity, configuration or dependency failure.

## 6. Failure classification

| Error code                    | Recommended investigation                       |
| ----------------------------- | ----------------------------------------------- |
| SMTP_TEMPORARY_FAILURE        | Provider availability and throttling            |
| SMTP_NETWORK_FAILURE          | Network connectivity and timeouts               |
| SMTP_CONFIGURATION_FAILURE    | Credentials, DNS and TLS configuration          |
| SMTP_PERMANENT_FAILURE        | Provider rejection and recipient validity       |
| SMTP_UNKNOWN_FAILURE          | Provider behavior and application integration   |
| TOKEN_DECRYPTION_FAILED       | Encryption key configuration and data integrity |
| DATABASE_UNAVAILABLE          | Database connectivity and query failures        |
| INVALID_EVENT_PAYLOAD         | Event producer and schema compatibility         |
| UNSUPPORTED_EVENT_TYPE        | Producer and consumer version compatibility     |
| UNKNOWN_PROCESSING_FAILURE    | Application defects and unexpected failures     |
| PROCESSING_ATTEMPTS_EXHAUSTED | Processing history and worker availability      |

## 7. Recovery procedures

### Worker crash

Allow the processing lease to expire. A healthy worker can reclaim the event if its attempt budget remains available.

### SMTP outage

Investigate provider availability. Avoid unnecessary worker scaling during the outage. Recoverable events can resume processing after the dependency is restored.

### Invalid SMTP credentials

Repair credentials using the approved secret-management process. Deploy or restart affected tasks if necessary to load updated credentials.

### Database outage

Restore database availability. Verify connectivity, connection pools and worker recovery before declaring the incident resolved.

### Encryption key mismatch

Verify the configured encryption key against the key used to encrypt existing events. Never print encryption keys or decrypted verification tokens.

### Terminal failure

Do not reset failed verification events to PENDING. Terminal event payloads have been removed.

Use the authorized resend-verification workflow to generate a new verification token and event when appropriate.

## 8. Security restrictions

- Never log raw verification tokens.
- Never expose encryption keys.
- Never export encrypted event payloads for routine troubleshooting.
- Never manually remove another worker's active lease.
- Never reset processing attempt counts without an approved recovery procedure.
- Use read-only database access for routine investigation.
- Do not bypass registration or verification security controls.

## 9. Proposed production monitoring

Monitor eligible pending event count, oldest pending age, expired leases, terminal failures, retry rate, processing duration and infrastructure failure rate.

CloudWatch metrics, dashboards and alarms must be implemented and validated before production registration is enabled.

## 10. Known limitations

- Ordinary SMTP does not guarantee exactly-once delivery.
- Infrastructure failures consume processing attempts.
- Terminal verification events cannot be replayed because their payloads are removed.
- Distributed circuit breaking is not implemented.
- Encryption key rotation is not implemented.
- Worker throughput is limited by sequential processing and polling.
- Production AWS deployment and infrastructure failure testing remain pending.

## 11. Incident closure

An incident may be closed after the dependency is restored, worker processing is healthy, the eligible backlog is decreasing, new verification requests succeed and outstanding terminal failures have an approved resolution.

Record the root cause, impact, recovery actions and preventive improvements.
