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
