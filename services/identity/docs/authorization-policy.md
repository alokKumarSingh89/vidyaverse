# Identity Authorization Policy

## Purpose

This document describes the authorization boundaries used
by the VidyaVerse Identity Service.

The Identity Service is responsible for authentication,
identity lifecycle, role management, permission management,
administrative session management and authorization auditing.

## Authorization Principles

- Deny access by default.
- Resolve current effective permissions from authoritative data.
- Do not rely exclusively on permissions embedded in JWTs.
- Independently enforce operation-specific permissions.
- Prevent unauthorized privilege escalation.
- Protect administrative and Super Admin accounts.
- Preserve transaction consistency and auditability.
- Do not interpret permission prefixes as wildcards.

## Effective Authorization

Effective authorization consists of:

- Assigned roles.
- Effective permissions derived from assigned roles.

A user may possess multiple roles.

The effective permission collection represents the union
of permissions granted through those roles.

## Personal Capabilities

The following permissions do not establish administrative rank:

| Permission               | Purpose                               |
| ------------------------ | ------------------------------------- |
| profile.read.self        | Read own profile                      |
| profile.update.self      | Update own profile                    |
| learning.access          | Access learning functionality         |
| guardian.children.read   | Read authorized child information     |
| guardian.children.manage | Manage authorized child relationships |

These capabilities remain subject to their own resource,
ownership, relationship and operation authorization checks.

Excluding a capability from administrative rank comparison
does not grant that capability to the administrative actor.

All new permissions are treated as administrative privileges
for boundary comparison unless explicitly classified otherwise.

## Strict Permission Delegation

The strict delegation policy compares all requested permissions
against the actor's effective permissions.

Personal capabilities are not excluded from strict delegation.

This helper does not independently authorize permission
management operations.

Existing role-permission management restrictions continue
to apply, including Super Admin requirements and protected
role restrictions.

## Administrative Permission Boundary

Administrative target management compares non-personal
target permissions against the actor's effective permissions.

The boundary applies alongside:

- Required operation permissions.
- Administrative role restrictions.
- Protected target role restrictions.
- Self-modification restrictions where applicable.
- Resource ownership checks.
- Role assignment and revocation allowlists.

Passing the permission boundary alone is not sufficient
to authorize an operation.

## Role Assignment and Revocation

Role management must verify:

1. Actor account eligibility.
2. Actor session validity.
3. Required operation permission.
4. Protected target role restrictions.
5. Target administrative permission boundary.
6. Role assignment or revocation allowlist.
7. Administrative permissions of the requested role.
8. Required step-up authorization.
9. Last eligible Super Admin protection where applicable.

Successful mutations invalidate affected sessions and
persist authorization audit events according to existing
transactional behavior.

## Administrative User Visibility

Administrative visibility must be enforced in the database.

An ordinary Admin must not receive accounts with:

- Protected ADMIN or SUPER_ADMIN roles.
- Administrative permissions outside the actor's authority.

Personal capabilities are excluded from administrative
privilege comparison.

The same visibility policy must be used for:

- User listing.
- Pagination totals.
- Direct user detail lookup.

Filtering must occur before pagination.

## Account Lifecycle

Administrative suspension and reactivation must enforce
operation-specific permissions and target restrictions.

Administrative privilege comparison must use the same
policy as administrative user visibility.

Suspension preserves existing session revocation,
password-reset invalidation and audit requirements.

## Administrative Session Management

Administrative session operations include:

- Listing target sessions.
- Revoking an individual session.
- Revoking all target sessions.

Each operation must enforce its required permission,
target role restrictions and administrative permission boundary.

Session revocation must not implicitly change account status.

## Super Admin Protection

Ordinary administrators cannot manage protected
administrative accounts through ordinary target operations.

Super Admin protection must preserve existing:

- Role restrictions.
- Step-up authorization.
- Account eligibility requirements.
- Last eligible Super Admin safeguards.
- Audit requirements.

## Permission Catalog

Permission management must reject unregistered permission codes.

A permission must be recognized by the application catalog
and exist in the database before it can be assigned through
role-permission management.

New permissions must be explicitly registered.

## Transaction Consistency

Authorization-sensitive operations use the existing
PostgreSQL transaction-level advisory lock.

Current authorization must be resolved within the relevant
transaction after acquiring the lock.

All participating operations must use compatible locking
and transaction ordering.

Advisory locks are released when the transaction commits
or rolls back.

Audit persistence and related security mutations must preserve
existing transactional guarantees.

## Step-up Authorization

Existing password and email OTP step-up authorization
requirements remain in effect.

The final mutation must independently revalidate current
authorization, even if a challenge was previously issued.

Challenge issuance and mutation policy consistency must
be verified before declaring authorization hardening complete.

## Regression History

An earlier implementation compared every target permission
against the actor's effective permissions.

This incorrectly prevented legitimate administrators from
managing students and parents when those administrators
did not possess personal learning or guardian capabilities.

The corrected design separates strict permission delegation
from administrative privilege comparison.

Regression tests must cover both allowed personal
capabilities and forbidden administrative privilege escalation.

## Testing Requirements

Authorization changes require:

- Unit tests.
- PostgreSQL integration tests.
- End-to-end tests.
- Protected role regression tests.
- Permission escalation regression tests.
- Transaction rollback tests.
- Concurrent mutation tests.
- Administrative visibility and pagination tests.
- Session invalidation tests.
- Step-up authorization tests.

## Outstanding Review Items

- Master Architect approval of personal capability classification.
- Step-up challenge issuance and mutation policy consistency.
- Consolidation of duplicate role catalogs.
- Verification of independently permission-controlled
  administrative detail and session summary fields.
- Confirmed unused-file cleanup.

These items must not be treated as completed solely because
the current automated test suites pass.

## Future Scope

The following features remain outside this hardening branch:

- Administrative user invitation and creation.
- Administrative user editing.
- User soft deletion and restoration.
- Deleted user management.
- Parent-child relationship management.
- Consent and privacy workflows.
- Adult account transition.
- Additional authentication mechanisms.

Future implementation must preserve the authorization
boundaries described in this document.
