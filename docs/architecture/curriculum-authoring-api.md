# Curriculum Authoring API

## Purpose

Allow authorized administrators to create curricula,
draft versions, learning units, learning concepts
and learning objectives.

## Endpoints

| Method | Path                                                                  | Permission        |
| ------ | --------------------------------------------------------------------- | ----------------- |
| POST   | /api/v1/curricula                                                     | curriculum.create |
| POST   | /api/v1/curricula/:curriculumId/versions                              | curriculum.create |
| POST   | /api/v1/curriculum-versions/:versionId/units                          | curriculum.update |
| POST   | /api/v1/curriculum-versions/:versionId/concepts                       | curriculum.update |
| POST   | /api/v1/curriculum-versions/:versionId/concepts/:conceptId/objectives | curriculum.update |

## Security

- Existing Identity authorization is reused.
- Request DTOs validate identifiers and content.
- Creator identity comes from the authenticated principal.
- New versions always start in DRAFT.
- Curriculum row locking protects version numbering.
- Draft transactions protect content mutations.
- Nested resource ownership is validated.
- Database errors are normalized.

## Existing functionality

Hierarchy movement, prerequisites, version cloning
and publication workflows remain unchanged.

## Limitations

This increment introduces creation operations only.

Content editing, deletion policies, authoring audit
events, academic catalog management and interactive
experience authoring require additional implementation.

Admin Web integration is a subsequent increment.

## Verification

DTO and service unit tests are provided.

Real HTTP authorization tests, concurrent database
version creation tests and publication-race tests
must pass before production readiness is claimed.

## Infrastructure

No new database migration, dependency or microservice.

## PostgreSQL integration coverage

The authoring integration suite verifies:

- Curriculum persistence.
- Duplicate curriculum code rejection.
- Unknown academic course rejection.
- Draft version creator attribution.
- Sequential version allocation.
- Concurrent version allocation.
- Nested learning unit persistence.
- Cross-version parent isolation.
- Duplicate unit code rejection.
- Learning concept persistence.
- Cross-version learning unit isolation.
- Duplicate concept code rejection.
- Learning objective persistence.
- Cross-version concept isolation.
- Duplicate objective code rejection.
- Non-editable version protection.
- Transaction rollback.

## Test database safety

Integration tests reuse the existing test database helper.

The helper requires:

- NODE_ENV=test.
- Local PostgreSQL.
- Database name curriculum_test_db.

The suite must never run against the development database.

Fixtures use unique curriculum codes. They are committed
to the isolated test database because concurrency tests
require independent PostgreSQL transactions.

The fixtures remain in the test database after execution.
Use the existing test database lifecycle for cleanup.

## Remaining security verification

- Real HTTP authentication and authorization tests.
- Archived version authoring tests.
- Concurrent publication and authoring race tests.
- Authoring audit events.
- Complete content size and hierarchy depth limits.

Passing database integration tests does not independently
establish production readiness.
