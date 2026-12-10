# Identity Integration Contract

## Admin Web

Implement independent user invitation, update, deletion,
deleted-user listing and restoration permissions.

Preserve role delegation, effective permission checks
and existing password/email OTP step-up workflows.

Do not expose protected child accounts through ordinary
administrative user management.

Dedicated child administration requires policy approval.

## Web Shell

Implement guardian dashboard, child creation, child editing,
child deletion, deleted-child listing and restoration.

Expose consent history, eligible consent withdrawal
and relationship-scoped audit history.

Use effective permissions for each applicable action.
Backend authorization remains authoritative.

Do not expose consent declaration or adult transition.

## Curriculum and Learning Engine

Guardian identity and child learning identity are distinct.

Never authorize child access using a client-supplied
child identifier alone.

A server-side guardian learning context must be designed
and approved before child learning access is enabled.

## Cross-service security

JWT signature validation alone cannot guarantee immediate
account, permission or session invalidation.

The Master Architect must coordinate session validation,
authorization freshness and token invalidation across services.

## Compatibility

Preserve existing endpoint prefixes and authentication contracts.

No Admin Web, Web Shell, Curriculum or Learning Engine
implementation changes are included in this Identity branch.
