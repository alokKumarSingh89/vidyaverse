# Admin Curriculum Explorer

## Purpose

Provide a read-only administrative workspace for exploring
curricula, versions, learning units and learning concepts.

## Application ownership

- Admin Web owns curriculum administration.
- Web Shell remains the student-facing application.
- Curriculum Service owns academic domain data.
- Identity Service owns authentication and authorization.

## Routes

- /curricula
- /curricula/:curriculumId/versions
- /curricula/:curriculumId/versions/:versionId
- /curricula/:curriculumId/versions/:versionId/units
- /curricula/:curriculumId/versions/:versionId/concepts
- /curricula/:curriculumId/versions/:versionId/concepts/:conceptId

## Security

- Existing server-side administrator sessions are reused.
- Curriculum read permission is required.
- Backend authorization remains authoritative.
- Resource identifiers are validated.
- Nested resource ownership is verified.
- Access tokens remain on the server.
- Forbidden and missing resources are handled separately.
- Unexpected service failures are not silently suppressed.

## Pagination

Version, unit and concept listings are paginated.
Concept pagination preserves the selected unit filter.

## Current limitations

- Read-only exploration.
- No curriculum authoring actions.
- No publication workflow actions.
- Unit parent labels are resolved within the current page.
- Objective, experience and prerequisite counts are displayed.
- Full objective and experience content is not yet displayed.
- Interactive learning rendering belongs to a future phase.

## Verification

- Curriculum table navigation tests.
- Explorer component tests.
- Permission and ownership tests.
- Pagination tests.
- Admin Web typecheck, lint and build.
- Platform regression tests.
- Manual browser verification.

## Infrastructure

No new dependencies, services or database migrations.
