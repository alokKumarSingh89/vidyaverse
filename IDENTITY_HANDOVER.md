# VidyaVerse Identity Service Handover

## 1. Status
- Branch: `feat/identity-guardian-child-managements`
- Snapshot commit: `7b87f9c`
- Authorization hardening: previously merged.
- User management completion: merged PR #60.
- Guardian branch: final verification and PR pending.
- Identity is not fully complete.

## 2. Architecture
- NestJS 12, ESM, strict TypeScript, Prisma 7.
- Service-owned PostgreSQL, Redis, pnpm/Turbo.
- Vitest unit, integration and authenticated HTTP tests.
- Existing microservices and micro-frontends preserved.
- No tenancy, organization model or new dependencies.

## 3. Completed capabilities
- Registration, verification, login, logout, refresh rotation.
- Password reset/change, sessions, devices, JWKS.
- Effective permission RBAC and privilege escalation protection.
- Password and email OTP administrative step-up.
- User invitation, editing, suspension and reactivation.
- User soft deletion, deleted-user listing and restoration.
- Self-profile editing.
- Guardian ownership and independent operation permissions.
- Multiple child profiles per guardian.
- Child creation, listing, viewing and editing.
- Child soft deletion, restoration and deletion provenance.
- Versioned consent and relationship-scoped audit history.
- Consent withdrawal; public declaration disabled.
- Protected child authentication and administrative visibility.
- Adult transition database foundation; conversion disabled.

## 4. Administrative API contracts
Base prefix: /api/v1
- POST /admin/users: invite ordinary user.
- GET /admin/users: ordinary user list.
- GET /admin/users/deleted: deleted ordinary users.
- GET /admin/users/:userId: details.
- PATCH /admin/users/:userId: displayName and reason.
- DELETE /admin/users/:userId: reason.
- POST /admin/users/:userId/restore: reason.
- Existing suspension/reactivation/session APIs retained.
- Existing role/permission/step-up/audit APIs retained.
- PATCH /users/me: displayName.

## 5. Guardian API contracts
- POST /guardian/children: displayName.
- GET /guardian/children: limit, offset.
- GET /guardian/children/deleted: limit, offset.
- GET /guardian/children/:childUserId: child summary.
- PATCH /guardian/children/:childUserId: displayName.
- DELETE /guardian/children/:childUserId: reason.
- POST /guardian/children/:childUserId/restore: reason.
- GET /guardian/children/:childUserId/consents.
- POST /guardian/children/:childUserId/consents/withdrawals.
- GET /guardian/children/:childUserId/audit.
- Withdrawal request: policyVersionId UUID.
- Child summary: userId, displayName, status,
  relationshipId, relationshipStatus, createdAt.
- Lists: items and pagination (limit, offset, total, hasMore).

## 6. New permission codes
- identity.user.create
- identity.user.update
- identity.user.delete
- identity.user.restore
- identity.user.deleted.list
- guardian.children.create
- guardian.children.update
- guardian.children.delete
- guardian.children.restore
- guardian.children.deleted.list
- guardian.consent.read
- guardian.consent.declare (public operation disabled)
- guardian.consent.withdraw
- guardian.audit.read
- Existing guardian.children.read retained.
- Legacy guardian.children.manage is not a wildcard.
- Existing delegated role mappings must be preserved.

## 7. Database
- User deletion metadata and previous status retained.
- Deletion provenance distinguishes ADMINISTRATION/GUARDIAN.
- Email uniqueness remains reserved for deleted users.
- ChildProfile and GuardianChildRelationship.
- ConsentPolicyVersion and GuardianConsentRecord.
- GuardianChildAuditEvent and AdultAccountTransition.
- Historical references protected by referential integrity.
- Completed adult transition prohibited by DB constraint.
- Total migration directories: 29.
- Relevant guardian migrations:
  - 20261209120254_guardian_child_foundation
  - 20261210010601_account_deletion_provenance
  - 20261210011219_guardian_consent_audit_foundation
  - 20261210011436_guardian_consent_event_sequence
  - 20261210013807_adult_account_transition_foundation

## 8. Integration
- Admin Web: independent CRUD and restoration actions.
- Web Shell: guardian dashboard and child management.
- Curriculum/Learning: coordinated authorization context.
- Child ID alone never authorizes learning access.
- Cross-service token/session invalidation pending.
- No frontend or other service modified by this branch.

## 9. Verification
- Change 07 checklist reported completed by user.
- Exact final test counts not supplied.
- Change 08 final verification pending actual execution.
- Prior failure baseline: 2674 passed, 39 failed.
- Do not represent expected counts as verified results.

## 10. Remaining engineering work
- Scalable database-side administrative audit privacy.
- Dedicated child authentication bypass regression tests.
- Verification-email delivery classification review.
- Concurrent adult transition regression coverage.
- Independent self-profile read permission verification.
- Dedicated administrative child management.

## 11. Master Architect decisions required
- Child eligibility, age and jurisdiction.
- Guardian identity and relationship verification.
- Multiple guardian authority and dispute handling.
- Consent publication, evidence and withdrawal effects.
- Child authentication and adult conversion policy.
- Retention, deletion and historical privacy requirements.
- Administrative authority over protected child accounts.

## 12. Super Admin readiness
- Can manage supported ordinary user business operations.
- Cannot manage all approved child business operations.
- Full Identity completion: NO.

## 13. Next action
- Verify branch, review outstanding restrictions and open PR.
- Obtain Master Architect decisions before enabling blocked flows.
- Preserve separate service ownership and integration contracts.
- Continue with eight related changes per feature branch.
- Use separate commits, complete files and fail-fast verification.
