# Admin Web Foundation

## Application

- Workspace: apps/admin-web
- Package: @vidyaverse/admin-web
- Development port: 3003
- Identity service port: 3001
- Curriculum service port: 3002

## Architecture

The administration application is an independent Next.js
application using server-side backend-for-frontend routes.

Shared design tokens are provided by @vidyaverse/ui.

## Authentication

- Credentials are submitted to the same-origin BFF.
- Identity issues the access token.
- Identity resolves the current authentication context.
- Administration access requires curriculum.read.
- Access tokens are stored in HttpOnly cookies.
- Production cookies use Secure and the __Host- prefix.
- Cookies use SameSite Strict.
- Login and logout require the configured request origin.
- Tokens are never returned in frontend JSON responses.
- Protected pages resolve current permissions server-side.
- Curriculum independently enforces backend authorization.
- Logout requires successful Identity session revocation.

## Curriculum

The dashboard and curriculum listing use real backend data.

Catalog status is distinct from curriculum version
publication status.

No publication statistics are fabricated.

## Current limitations

- Access-token-only browser session.
- No refresh-token rotation or persistent BFF session.
- Users must authenticate again after access-token expiry.
- Login currently generates a new device identifier.
- Full browser E2E and BFF integration tests are pending.
- Production CSP and ingress configuration are pending.
- Administration entry currently requires curriculum.read.
- Curriculum mutation UI is not included.
- Production deployment requires HTTPS.
