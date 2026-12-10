# Guardian API Contract

Base prefix: /api/v1

All operations require an authenticated eligible guardian,
the PARENT role and the registered operation permission.

## Endpoints

| Method | Path                                                 | Permission                     |
| ------ | ---------------------------------------------------- | ------------------------------ |
| POST   | /guardian/children                                   | guardian.children.create       |
| GET    | /guardian/children                                   | guardian.children.read         |
| GET    | /guardian/children/deleted                           | guardian.children.deleted.list |
| GET    | /guardian/children/:childUserId                      | guardian.children.read         |
| PATCH  | /guardian/children/:childUserId                      | guardian.children.update       |
| DELETE | /guardian/children/:childUserId                      | guardian.children.delete       |
| POST   | /guardian/children/:childUserId/restore              | guardian.children.restore      |
| GET    | /guardian/children/:childUserId/consents             | guardian.consent.read          |
| POST   | /guardian/children/:childUserId/consents/withdrawals | guardian.consent.withdraw      |
| GET    | /guardian/children/:childUserId/audit                | guardian.audit.read            |

## Request contracts

- Create and update: displayName.
- Delete and restore: reason.
- Consent withdrawal: policyVersionId UUID.
- Pagination: limit 1-100, offset 0-100000.
- Default pagination: limit 20, offset 0.

## Response contracts

Child summary:
userId, displayName, status, relationshipId,
relationshipStatus, createdAt.

Updated child:
child summary plus changed.

Deleted child summary:
child summary plus deletedAt.

List:
items and pagination containing limit, offset,
total and hasMore.

Deletion:
success, userId, status, deletedAt, changed,
revokedSessions.

Restoration:
success, userId, previousStatus, status,
deletedAt, changed.

Consent history:
recordId, policyVersionId, policyCode,
policyVersion, documentHash, action, recordedAt.

Consent withdrawal:
recordId, policyVersionId, action,
recordedAt, changed.

Guardian audit:
eventId, action, changed, createdAt.

## Security

- Ownership is resolved server-side.
- Child-specific operations require an active relationship.
- Unauthorized ownership access returns not found.
- Administrative roles do not bypass ownership.
- Deleted profiles remain protected.
- Other guardians' identities and history are not exposed.
- Responses must not be cached.
- Independent child authentication is prohibited.

## Disabled operations

- Public consent declaration.
- Additional guardian assignment.
- Guardian authority transfer.
- Independent child authentication.
- Actual adult account conversion.
- Dedicated administrative child lifecycle operations.
