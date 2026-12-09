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

## Permission mutation API

POST /api/v1/admin/step-up/role-permission-challenges

Creates a password-verified OTP challenge bound to the
target role and canonical permission request digest.

POST /api/v1/admin/step-up/challenges/:challengeId/verify

Reuses the existing OTP verification endpoint.

PUT /api/v1/admin/roles/:roleCode/permissions

Requires a single-use X-Step-Up-Authorization header.

The request includes expectedPermissions and permissions.

The mutation rechecks current administrator authorization,
active session status and the expected permission snapshot.

Permission assignments, authorization invalidation and
audit records are written within one transaction.

## Seed reconciliation

Existing non-SUPER_ADMIN role assignments are preserved
during authorization seed execution.

Default permissions are assigned when a role is created.

SUPER_ADMIN remains protected from runtime permission editing.

## Compatibility

Existing ASSIGN_ROLE and REVOKE_ROLE challenges remain
supported.

The legacy challenge creation endpoint explicitly rejects
UPDATE_ROLE_PERMISSIONS.

## Verification requirements

Before production exposure, verify real PostgreSQL
transactions, challenge replay rejection, OTP expiration,
permission digest mismatch, concurrent mutations,
session invalidation and seed persistence.

Admin Web permission editing remains the next increment.

## Admin Web permission editor

Route:

/access-management/roles/:roleCode/edit

The editor loads registered permissions and the current role
permission snapshot from Identity.

Administrators can search permissions, grant or revoke
permissions, reset changes and review the resulting difference.

Only authorized Super Administrators can open the editor.
The SUPER_ADMIN role remains protected.

The browser submits password verification and OTP verification
through same-origin Next.js BFF endpoints.

Identity access tokens and single-use step-up authorization
tokens remain server-side.

The original and requested permission sets are frozen when
the administrator reviews the change.

Identity independently validates the request digest,
current role membership, session status and permission snapshot.

After a successful mutation, affected users may need to
authenticate again.

If the mutation outcome cannot be confirmed, reload the
role details before attempting another permission change.

Dedicated PostgreSQL and HTTP security regression coverage
remains required before production deployment.
