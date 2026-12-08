# Role Permission Management

## Ownership

Identity owns role definitions, registered permissions,
role-permission assignments and authorization audit records.

Admin Web must not access the Identity database directly.

## Authorization policy

Only authenticated super administrators may modify
permissions assigned to other roles.

The SUPER_ADMIN role is protected.

Only registered permission codes may be assigned.

## Concurrency

Permission changes require an expected permission snapshot.

The mutation transaction must acquire the existing
authorization transaction lock.

Stale snapshots must return HTTP 409.

## Session invalidation

Affected user authorization versions must be incremented.

Affected active sessions must be revoked.

## Audit

Permission changes must record:

- Actor user and session.
- Target role.
- Previous and resulting permission sets.
- Added and removed permissions.
- Affected user count.
- Revoked session count.

## Step-up authentication

The authorization must be bound to the actor,
session, target role and exact permission change.

Authorization must be short-lived and single-use.

## Seed behavior

Existing seed behavior restores default assignments.

Before exposing permission mutations, seed behavior must
be updated so intentional permission revocations persist.

## Implementation status

This increment introduces persistence, validation,
permission policies, difference calculation,
session invalidation and audit primitives.

It does not expose a permission mutation endpoint.

Step-up integration, transactional orchestration,
seed reconciliation, database integration tests and
Admin Web editing remain required.
