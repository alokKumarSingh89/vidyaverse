# Admin User Management

## Scope

Read-only user administration within the existing Admin Web workspace.

## Capabilities

- User listing
- Search by email and display name
- Account status filtering
- Assigned role filtering
- Offset-based pagination
- User details
- Assigned role visibility
- Session and device summaries

## Architecture

Browser -> Admin Web -> Identity Service -> PostgreSQL

The Admin Web application uses the existing server-side session
infrastructure. Identity access tokens remain server-side.

## Authorization

User listing requires identity.user.list.

User details require identity.user.read.

The Identity service remains the authoritative authorization boundary.
Existing ADMIN and SUPER_ADMIN role restrictions and target visibility
policies are preserved.

Frontend navigation is not a security boundary.

## Security

- Server-side authenticated requests
- No browser exposure of Identity access tokens
- No caching of Identity service responses
- Bounded response bodies
- Runtime response validation
- Validated UUID identifiers
- Encoded query parameters
- Permission-based page access
- No direct database access from Admin Web
- No new mutation endpoints

## Pagination

The existing Identity API supports a maximum offset of 10000.
Admin Web uses a page size of 20.

## Limitations

Workspace admission currently requires curriculum.read.

Role assignment and permission management are not implemented
in this feature.

The existing role catalog is enum-based. Supporting custom roles
will require a separate schema and authorization policy review.

Existing Identity role mutation endpoints must be protected by
step-up authentication before the corresponding UI is released.

Session and device summaries follow the existing user-details API
contract. No additional session mutation privileges are granted.

## Follow-up

Implement operation-bound step-up authentication, followed by
secure role assignment and dynamic role permission management.
