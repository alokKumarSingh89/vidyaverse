# Identity User Management Contract

## Scope

Administrative user management and self-profile management.
Guardian-managed child accounts are a separate implementation.

## Administrative API

Base path: /api/v1/admin/users

| Method | Path | Required permission |
|---|---|---|
| GET | / | identity.user.list |
| GET | /:userId | identity.user.read |
| POST | / | identity.user.create |
| PATCH | /:userId | identity.user.update |
| DELETE | /:userId | identity.user.delete |
| GET | /deleted | identity.user.deleted.list |
| POST | /:userId/restore | identity.user.restore |
| POST | /:userId/suspend | identity.user.suspend |
| POST | /:userId/reactivate | identity.user.reactivate |

## Self-profile API

Base path: /api/v1/users/me

| Method | Permission |
|---|---|
| GET | profile.read.self |
| PATCH | profile.update.self |

Self-profile mutations must derive ownership from the
authenticated identity, never a caller-supplied user ID.

## Invitation

Administrative creation uses the invitation workflow.
The recipient establishes their own credentials.
Administrators must not assign or retrieve user passwords.

## Profile editing

Administrative profile updates support approved editable fields.
Email changes require a separate verified workflow.
Profile editing must not implicitly modify roles or account status.

## Soft deletion

- Users are soft-deleted, not physically removed.
- Deleted accounts use DEACTIVATED status and deletion metadata.
- Ordinary user listings exclude deleted accounts.
- Deleted users have a separate permission-controlled listing.
- Deleted email addresses remain reserved.
- Administrative self-deletion is prohibited.
- The last eligible Super Admin must remain protected.
- Privileged targets require effective authorization checks.
- Authentication credentials and sessions must be handled safely.
- Account lifecycle operations produce audit records.

## Restoration

- Restoration requires an independent permission.
- Restore the previous status only when eligible.
- Suspended accounts must not automatically become active.
- Unknown previous status must not cause automatic activation.
- Clear deletion metadata on successful restoration.
- Previously revoked sessions and tokens must remain revoked.
- Pending accounts may require fresh email verification.

## Administrative visibility

Administrative access uses current effective permissions.
Personal capabilities are distinguished from privileged permissions.
Direct permission delegation remains strictly controlled.
Unknown permission codes must not be delegated.

Session and device summaries require independent authorization.
Clients must handle null summaries when access is not granted.

## Admin Web integration

- Display create, edit, delete and restore actions independently.
- Use a dedicated deleted-user view.
- Preserve pagination and server-side filtering.
- Require reasons for administrative lifecycle operations.
- Display confirmation dialogs for deletion and restoration.
- Do not expose credentials or internal token values.
- Refresh affected data after successful mutations.
- Handle authorization failures even when an action was visible.
- Do not use client-side authorization as a security boundary.

## Web Shell integration

- Provide authenticated self-profile editing.
- Use the existing authentication and session architecture.
- Handle revoked sessions and rejected refresh requests.
- Never allow profile editing to modify administrative privileges.

## Error handling

Clients must handle authentication, authorization, validation,
not-found, conflict, rate-limit and service-unavailable responses.

Exact response DTOs and status codes are defined by the
corresponding Identity controllers and service implementations.

## Security and operational requirements

- Preserve current database-backed authorization checks.
- Preserve password and email OTP step-up where required.
- Preserve transactional authorization and lifecycle protections.
- Never use production data for integration or E2E tests.
- Do not reset databases to hide test-isolation failures.
- Do not overwrite existing delegated role permissions.

## Remaining dependencies

- Admin Web implementation of the new contracts.
- Web Shell self-profile integration.
- Guardian and child account management.
- Consent, privacy and adult-transition requirements.
- Approved retention and account-recovery policies.
- Verified cross-service access-token invalidation behavior.

This document describes the intended integration contract.
Successful regression tests are required before release.
