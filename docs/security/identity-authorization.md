# Identity Authorization Security

## Authorization model

VidyaVerse Identity implements database-backed
role-based access control.

JWT access tokens identify the authenticated user
and session. Roles and permissions are resolved
from the database.

Administrative operations require both an
administrative role and explicit permissions.

## Administrative privilege boundaries

ADMIN can manage ordinary application roles.

ADMIN cannot manage ADMIN or SUPER_ADMIN
accounts or assign administrative roles.

SUPER_ADMIN can manage administrative roles
according to the role management policy.

Administrators cannot modify their own roles.

## Transactional authorization

Role mutations acquire a shared PostgreSQL
transaction advisory lock.

Actor and target accounts are locked.

Actor session validity and authorization are
checked again inside the transaction.

Role mutations, session invalidation and audit
events are committed atomically.

All future authorization writers must follow
the same transaction locking protocol.

## Session invalidation

Successful role changes revoke existing active
sessions belonging to the target account.

Idempotent role mutations preserve sessions.

Revoked sessions cannot authenticate using
previously issued access tokens.

## Administrative permission activation

Administrative write permissions are not
automatically enabled by the default seed.

A standalone development-only CLI can enable
or disable the predefined administrative grants.

The CLI must never be exposed through an HTTP API.

The CLI rejects non-development environments
and non-local identity databases.

Permission activation is transactional.

Existing access tokens do not bypass subsequent
permission revocation.

## Administrator bootstrap

Initial SUPER_ADMIN provisioning is an
out-of-band operation.

The permanent bootstrap state prevents
repeating the bootstrap after role or audit
record removal.

The bootstrap state is protected against
ordinary update, delete and truncate operations.

Database owners and privileged operators can
bypass database triggers.

Production database privilege separation is
therefore required.

## Security audit

Role mutations and initial administrator
provisioning produce structured audit events.

Audit reads require SUPER_ADMIN and explicit
identity.audit.read permission.

Audit queries use bounded cursor pagination.

Audit responses expose only approved fields.

Audit responses must not contain passwords,
password hashes, refresh tokens, access tokens,
or signing keys.

## Rate limiting

Administrative endpoints use authenticated
administrator identities for Redis rate limits.

Read and mutation quotas are separate.

Redis failures must not silently bypass
administrative rate limiting.

## Production deployment restrictions

The following controls remain mandatory before
production administrative permission activation:

- Privileged multi-factor authentication.
- Recent authentication for sensitive mutations.
- Production operator authentication.
- Controlled permission activation and approval.
- Permission activation audit records.
- Audit access logging.
- Database privilege separation.
- Tamper-resistant audit retention.
- Administrator recovery procedures.
- Last-administrator protection across account
  suspension, deletion and credential removal.
- Managed JWT signing keys.
- Security monitoring and alerting.

Development permission activation is not a
production administrative security mechanism.
