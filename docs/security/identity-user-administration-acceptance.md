# Identity User Administration Acceptance

Complete each item only after successful verification.

## Build quality

- [ ] TypeScript typecheck passes
- [ ] Lint passes
- [ ] Production build passes
- [ ] Prisma schema validation passes
- [ ] Database migrations are current
- [ ] Unit tests pass
- [ ] PostgreSQL integration tests pass
- [ ] Real JWT E2E tests pass
- [ ] GitHub Actions passes

## Authorization

- [ ] Missing access token rejected
- [ ] Invalid access token rejected
- [ ] Ordinary users cannot access administrative APIs
- [ ] ADMIN cannot manage privileged targets
- [ ] Self-suspension rejected
- [ ] Self-reactivation rejected
- [ ] Removed permissions take effect for existing JWTs
- [ ] Hidden account details are not disclosed

## Suspension

- [ ] Account status persisted
- [ ] All target sessions revoked
- [ ] Existing access tokens rejected
- [ ] Existing refresh tokens rejected
- [ ] Password reset tokens revoked
- [ ] Unrelated sessions preserved
- [ ] Repeated suspension is idempotent
- [ ] Last eligible SUPER_ADMIN protected

## Reactivation

- [ ] Eligible suspended account reactivated
- [ ] Previously revoked sessions remain revoked
- [ ] Previously issued access tokens remain rejected
- [ ] Previously issued refresh tokens remain rejected
- [ ] New password login succeeds
- [ ] Repeated reactivation is idempotent

## Session management

- [ ] Individual session revocation verified
- [ ] Revoke-all verified
- [ ] Cross-account session revocation rejected
- [ ] Revocation immediately invalidates JWT
- [ ] Revocation immediately invalidates refresh token

## Transactions

- [ ] Audit failure rolls back account suspension
- [ ] Audit failure rolls back account reactivation
- [ ] Audit failure rolls back session revocation
- [ ] Concurrent duplicate suspension is consistent
- [ ] Concurrent duplicate reactivation is consistent
- [ ] Concurrent privileged mutations preserve availability
- [ ] Session issuance races investigated

## Audit

- [ ] Lifecycle events persisted
- [ ] Correct actor and target recorded
- [ ] Correct previous and resulting status recorded
- [ ] Administrative reason recorded
- [ ] Audit queries restricted to SUPER_ADMIN
- [ ] Pagination and filtering validated

## Rate limiting

- [ ] Administrative mutation quota enforced
- [ ] Redis failure fails closed

## Permission activation

- [ ] Production activation rejected
- [ ] Non-local database activation rejected
- [ ] Development activation is idempotent
- [ ] Unrelated permissions preserved
- [ ] Administrative permissions disabled after testing

## Production release blockers

- Privileged MFA and recent authentication
- Production operator approval workflow
- Session issuance and account lifecycle concurrency
- Audit tamper resistance and retention
- Audit access logging
- Production monitoring and incident alerts
- Complete refresh-token and password-login regression
- Database privilege separation
