# Admin Authorization Catalog

## Application

apps/admin-web

## Routes

- /access-management
- /access-management/roles
- /access-management/roles/[roleCode]
- /access-management/permissions

## Identity APIs

- GET /api/v1/admin/roles
- GET /api/v1/admin/roles/:code
- GET /api/v1/admin/permissions

## Security

All pages resolve the existing administrator session.

Role access requires identity.role.read.

Permission catalog access requires identity.permission.read.

Identity independently enforces administrator roles
and required permissions.

Access tokens remain server-side.

Backend responses are validated before rendering.

## Data ownership

Identity owns role definitions, permission definitions
and role-permission assignments.

Admin Web does not access the Identity database directly.

## Current functionality

- Search roles.
- Inspect role details.
- Inspect assigned permissions.
- Search registered permissions.
- Group permissions by domain.
- Permission-aware navigation.

## Limitations

This increment is read-only.

Permission grants, revocations, step-up authorization,
runtime audit events and custom role creation are not
implemented by this increment.

Catalog filtering is performed in Admin Web after
fetching the existing bounded service response.
