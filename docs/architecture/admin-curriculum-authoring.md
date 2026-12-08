# Admin Curriculum Authoring

## Application

apps/admin-web

## Supported operations

- Create curriculum.
- Create draft version.
- Create learning unit.
- Create learning concept.
- Create learning objective.

## Architecture

Browser forms invoke Next.js Server Actions.

Server Actions resolve the existing administrator
session, verify permissions, validate form data
and call the Curriculum service using the
server-only service client.

The Curriculum service remains the authoritative
security and lifecycle boundary.

## Security

- Identity access tokens remain server-side.
- Curriculum permissions are checked per mutation.
- Form payloads use explicit field allowlists.
- Curriculum and version ownership is checked.
- Content authoring is restricted to draft versions.
- Backend transaction enforcement remains mandatory.

## Limitations

Program course selection temporarily requires a UUID.

Learning unit options are loaded from paginated
query APIs with a bounded request count.

Editing, deletion, publication controls, searchable
academic catalog selection and interactive experience
configuration are subsequent increments.

## Infrastructure

No new dependency, database migration or service.
