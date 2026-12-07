# Identity Authorization API

## Base URL

Development: http://localhost:3001/api/v1

## Authentication

All authorization endpoints require a valid Bearer access token.

The identity service validates the token and associated session.

Roles and permissions are resolved from PostgreSQL.

## API endpoints

| Method | Endpoint                             | Required role        | Permission               |
| ------ | ------------------------------------ | -------------------- | ------------------------ |
| GET    | /users/me/authorization              | Authenticated        | None                     |
| GET    | /admin/roles                         | ADMIN or SUPER_ADMIN | identity.role.read       |
| GET    | /admin/roles/:code                   | ADMIN or SUPER_ADMIN | identity.role.read       |
| GET    | /admin/permissions                   | ADMIN or SUPER_ADMIN | identity.permission.read |
| GET    | /admin/users/:userId/roles           | ADMIN or SUPER_ADMIN | identity.role.read       |
| PUT    | /admin/users/:userId/roles/:roleCode | ADMIN or SUPER_ADMIN | identity.role.assign     |
| DELETE | /admin/users/:userId/roles/:roleCode | ADMIN or SUPER_ADMIN | identity.role.revoke     |
| GET    | /admin/security-audit                | SUPER_ADMIN          | identity.audit.read      |

## Supported roles

- STUDENT
- PARENT
- ADMIN
- SUPER_ADMIN
- CONTENT_MANAGER
- CONTENT_REVIEWER
- EXAM_MANAGER
- SUPPORT_AGENT

## Administrative role management

ADMIN can manage non-administrative roles.

SUPER_ADMIN can manage administrative and non-administrative roles according to the role management policy.

Administrators cannot modify their own roles.

Successful role mutations revoke existing active sessions belonging to the target user.

Idempotent mutations do not revoke sessions.

Role changes and audit events are persisted in the same database transaction.

## Administrative rate limits

| Operation              | Requests per minute per administrator |
| ---------------------- | ------------------------------------: |
| User role listing      |                                    60 |
| Role assignment        |                                    10 |
| Role revocation        |                                    10 |
| Security audit listing |                                    30 |

Assignment and revocation have independent quotas.

Administrative rate limiting fails closed when Redis is unavailable.

Catalog endpoints are not covered by these operation-specific quotas.

## Role mutation response

```json
{
  "success": true,
  "userId": "11111111-1111-4111-8111-111111111111",
  "roleCode": "CONTENT_MANAGER",
  "changed": true,
  "revokedSessions": 1
}
```

## Security audit filters

- limit: integer between 1 and 100, default 20
- cursor: continuation cursor
- action: security audit action
- outcome: SUCCESS or NO_CHANGE
- actorType: USER or SYSTEM
- actorUserId: UUID
- targetUserId: UUID
- roleCode: supported role code
- from: inclusive ISO timestamp with timezone
- to: exclusive ISO timestamp with timezone

Audit results are ordered by createdAt descending and id descending.

Pagination does not guarantee a frozen database snapshot.

## HTTP status codes

| Status | Meaning                             |
| ------ | ----------------------------------- |
| 200    | Successful operation                |
| 400    | Invalid request                     |
| 401    | Missing or invalid authentication   |
| 403    | Insufficient authorization          |
| 404    | Resource not found                  |
| 409    | Role management policy conflict     |
| 429    | Rate limit exceeded                 |
| 503    | Required infrastructure unavailable |

## Development operations

Initial administrator provisioning:

```bash
ALLOW_SUPER_ADMIN_PROVISIONING=true \
pnpm --filter @vidyaverse/identity admin:provision \
  --user-id USER_UUID --confirm
```

Inspect administrative permissions:

```bash
pnpm --filter @vidyaverse/identity admin:permissions status
```

Enable administrative permissions:

```bash
pnpm --filter @vidyaverse/identity admin:permissions \
  enable --confirm-admin-permissions
```

Disable administrative permissions:

```bash
pnpm --filter @vidyaverse/identity admin:permissions \
  disable --confirm-admin-permissions
```

These operations are restricted to local development.

## Production restrictions

Administrative permission activation is not approved for production.

See ../security/identity-authorization.md for outstanding security requirements.
