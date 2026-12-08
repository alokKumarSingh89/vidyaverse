# VidyaVerse Curriculum Service

## Product

VidyaVerse - Learn by Experience

Learn. Visualize. Practise. Master.

## Scope

LKG through Master's degree.

## Technology

- NestJS
- TypeScript
- Prisma 7
- PostgreSQL
- Vitest
- REST APIs
- Independent service database

## Service ownership

The Curriculum Service owns academic structures,
curriculum content metadata, versioning, learning
objectives and publishing workflows.

It does not own authentication, subscriptions,
assessment attempts or learner progress.

## Service dependencies

Identity Service:

- Authentication
- User identifiers
- Administrative authorization

Learning Service:

- Learning sessions
- Learning progress
- Concept mastery

Assessment Service:

- Questions
- Practice assessments
- Examinations
- Evaluation

AI Platform:

- Content generation
- Translation assistance
- Visual learning assistance
- AI tutoring

## Network configuration

Development port: 3002

API prefix: /api/v1

## Database

Development database: curriculum_db

Test database: curriculum_test_db

The Curriculum Service will own its Prisma schema,
generated client and migrations.

## Publishing lifecycle

DRAFT
IN_REVIEW
CHANGES_REQUESTED
APPROVED
PUBLISHED
ARCHIVED

AI-generated content must undergo appropriate validation
and review before publishing.

## Localization

The platform supports independent language preferences
for learners and parents.

Curriculum content translations must preserve academic
meaning and curriculum version consistency.

## Current implementation

- Service bootstrap
- Environment validation
- Security headers
- Restricted CORS configuration
- Request validation
- Liveness endpoint
- Education domain constants
- Unit and HTTP E2E test foundation

## Pending implementation

- PostgreSQL and Prisma integration
- Database readiness endpoint
- Academic domain persistence
- Authentication and authorization
- Curriculum management APIs
- Versioning and publishing
- Localization persistence
- CI integration
- Production deployment
