# Identity Authorization Acceptance Checklist

## Authentication

- [ ] Missing JWT is rejected.
- [ ] Invalid JWT is rejected.
- [ ] Expired JWT is rejected.
- [ ] Revoked sessions are rejected.
- [ ] Revoked devices are rejected.
- [ ] Suspended accounts are rejected.

## Authorization

- [ ] Ordinary users cannot access administrative APIs.
- [ ] Administrative roles require explicit permissions.
- [ ] Malformed authorization metadata fails closed.
- [ ] Public routes cannot bypass authorization requirements.
- [ ] Permission revocation affects existing access tokens.
- [ ] Multiple role permissions are resolved correctly.

## Role management

- [ ] ADMIN cannot assign administrative roles.
- [ ] ADMIN cannot manage privileged accounts.
- [ ] Administrators cannot modify their own roles.
- [ ] Role assignment is transactional.
- [ ] Role revocation is transactional.
- [ ] Duplicate role mutations are idempotent.
- [ ] Concurrent role mutations preserve consistency.
- [ ] Last eligible SUPER_ADMIN role removal is prevented.
- [ ] Successful mutations revoke target sessions.
- [ ] Unchanged assignments preserve target sessions.
- [ ] Audit failures roll back role mutations.

## Administrator provisioning

- [ ] Initial provisioning requires an eligible account.
- [ ] Duplicate provisioning is idempotent.
- [ ] Concurrent bootstrap allows only one initial administrator.
- [ ] Bootstrap state survives audit deletion.
- [ ] Bootstrap state survives role removal.
- [ ] Ordinary bootstrap state deletion is rejected.
- [ ] Ordinary bootstrap state updates are rejected.
- [ ] Bootstrap state truncation is rejected.
- [ ] Production provisioning CLI execution is rejected.

## Security audit

- [ ] Audit access requires SUPER_ADMIN.
- [ ] Audit access requires explicit permission.
- [ ] Audit pagination is bounded.
- [ ] Invalid cursors are rejected.
- [ ] Audit filters work correctly.
- [ ] Pagination does not duplicate records in a static dataset.
- [ ] Sensitive authentication secrets are excluded.

## Infrastructure

- [ ] PostgreSQL failures do not bypass authorization.
- [ ] Redis failures do not bypass administrative rate limiting.
- [ ] Administrative quotas are isolated by user.
- [ ] Integration tests use dedicated test databases.
- [ ] Integration and E2E tests execute sequentially.

## Development release

- [ ] TypeScript typecheck passes.
- [ ] Lint passes.
- [ ] Build passes.
- [ ] Unit tests pass.
- [ ] Integration tests pass.
- [ ] E2E tests pass.
- [ ] GitHub CI passes.
- [ ] Administrative write grants are disabled after testing.

## Production release blockers

- [ ] Privileged MFA.
- [ ] Recent authentication for privileged operations.
- [ ] Production administrator provisioning.
- [ ] Controlled permission activation and approval.
- [ ] Persistent permission activation audit.
- [ ] Audit access logging.
- [ ] Tamper-resistant audit storage.
- [ ] Database privilege separation.
- [ ] Administrator recovery procedures.
- [ ] Last-administrator protection across all account lifecycle operations.
- [ ] Managed JWT signing keys.
- [ ] Production monitoring and alerting.

Production release is not approved until the applicable blockers are resolved.
