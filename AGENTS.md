# VidyaVerse — Engineering Instructions

## 1. Project Mission

Build a production-grade AI-powered interactive
and multilingual education platform.

## 2. Sources of Truth

Read the relevant documentation before implementation:

- docs/product/vision.md
- docs/product/prd.md
- docs/product/mvp-scope.md
- docs/product/business-rules.md
- docs/product/backlog.md

Report conflicting requirements instead of silently
selecting one interpretation.

## 3. Repository Rules

- Preserve the established monorepo structure.
- Do not rename or relocate existing applications
  without explicit approval.
- Do not introduce unnecessary applications or services.
- Use pnpm for JavaScript and TypeScript packages.
- Use uv for Python services.
- Commit dependency lockfiles.
- Do not commit credentials or personal information.

## 4. Engineering Rules

- Use production-oriented folder structures.
- Maintain explicit module boundaries.
- Prefer dependency injection.
- Separate domain logic from infrastructure.
- Validate external inputs.
- Use structured error handling.
- Avoid unnecessary dependencies.
- Do not change unrelated functionality.
- Document significant architectural decisions.

## 5. TypeScript Rules

- Enable strict TypeScript settings.
- Avoid unsafe any types.
- Validate external data at runtime.
- Prefer explicit contracts at service boundaries.
- Maintain backward compatibility where required.

## 6. Python Rules

- Use project-specific Python environments.
- Use type annotations.
- Validate external data.
- Keep AI providers behind abstractions.
- Separate prompts, orchestration and domain logic.
- Maintain automated tests.

## 7. Database Rules

- Database-owning services own their schemas.
- Database-owning services own their migrations.
- Services shall not directly modify another
  service's database.
- Database changes require migration review.
- Preserve data integrity and transactional boundaries.

## 8. AI Rules

- Treat AI output as untrusted data.
- Validate structured AI output.
- Do not execute arbitrary AI-generated code.
- Track model and prompt versions.
- Track token usage and generation costs.
- Store reusable generated content.
- Prefer deterministic validation where available.
- Do not use student data for model training by default.

## 9. Examination Rules

- Server-side time is authoritative.
- Published examination versions are immutable.
- Objective scoring must be deterministic.
- Submission operations must support idempotency.
- AI must not be required during live examinations.
- Scoring changes must be auditable.

## 10. Security and Privacy

- Enforce authentication and authorization server-side.
- Apply least-privilege access.
- Protect uploaded student documents.
- Do not log sensitive student information.
- Apply child safety and privacy requirements.
- Use secure secret management.
- Include security tests for sensitive workflows.

## 11. Testing Rules

- Add unit tests for domain logic.
- Add integration tests for infrastructure boundaries.
- Add E2E tests for critical user journeys.
- Test failure scenarios.
- Test authorization boundaries.
- Do not claim tests passed unless they were executed.

## 12. Development Workflow

For each feature:

1. Identify applicable requirements.
2. Review existing architecture.
3. Define acceptance criteria.
4. Implement the smallest complete change.
5. Add automated tests.
6. Run relevant quality checks.
7. Update documentation.
8. Report changes and unresolved issues.

## 13. Completion Criteria

A feature is complete when:

- Acceptance criteria are satisfied.
- Required tests pass.
- Relevant documentation is updated.
- Security implications are reviewed.
- Known limitations are reported.
- No unrelated changes are introduced.

## 14. Prohibited Actions

- Publishing unvalidated educational content.
- Exposing correct answers during active examinations.
- Introducing paid advantages in prize competitions.
- Committing credentials.
- Silently modifying product requirements.
- Destructive database changes without approval.
- Claiming unexecuted tests have passed.

## 15. Architecture References

Before implementing a new service or application, review:

- docs/architecture/overview.md
- docs/architecture/service-boundaries.md
- docs/architecture/frontend-architecture.md
- docs/architecture/data-architecture.md
- docs/architecture/communication-patterns.md
- docs/decisions/

Do not introduce a new service, database or
communication mechanism without evaluating
the established architecture.

Architecture changes shall be documented
through an appropriate ADR.

## 16. AI Architecture References

Before implementing AI functionality, review:

- docs/ai/ai-strategy.md
- docs/ai/content-validation.md
- docs/ai/question-generation.md
- docs/ai/document-intelligence.md
- docs/ai/visualization-contracts.md
- docs/ai/model-evaluation-and-cost.md

Use provider-independent interfaces.

Use deterministic validation where appropriate.

Do not introduce unrestricted AI agent loops.

Enforce execution budgets and retry limits.

Do not publish unvalidated educational content.

AI-generated visualization configurations
shall use registered component schemas.

Uploaded documents shall be treated as
untrusted input.

## 17. Security and Privacy References

Before implementing security-sensitive functionality,
review all documents under docs/security/.

Enforce backend authorization for every
protected resource.

A role alone shall not grant access
to unrelated student resources.

Do not expose authentication credentials,
student documents or examination answer keys.

Do not introduce AI provider credentials
into frontend applications.

Child data processing shall follow
applicable consent and privacy requirements.

## 18. Educational Scope

The long-term product scope covers
Class 1 through master's degree.

The initial pilot remains Class 6–8 mathematics.

Do not introduce curriculum assumptions
that prevent university education support.

## 19. AI Investment Strategy

Use the OpenAI API through the
provider-independent AI architecture initially.

Defer dedicated model-training hardware
and custom model training until justified
by business resources and verified datasets.

## 20. Business Architecture References

Before implementing subscription, payment
or championship functionality, review
all documents under docs/business/.

Subscription features shall use
explicit entitlements.

Do not hardcode subscription plan names
into business authorization logic.

Do not trust client-supplied payment amounts
or payment success callbacks.

Payment events shall be verified,
idempotent and auditable.

Costly AI operations shall enforce
atomic usage reservations.

Prize championship entry shall remain free.

Subscription purchases shall not influence
competition scores or rankings.

Valuable prizes shall remain disabled
until legal and operational approval.

## 21. Engineering and Delivery Standards

Review the CI/CD, testing and deployment
architecture documents before introducing
new application or infrastructure workflows.

Preserve committed dependency lockfiles.

Do not disable automated checks merely
to make a pipeline pass.

Do not expose production credentials
to untrusted workflows.

Use deterministic fixtures for ordinary
AI-related automated tests.

Real AI evaluation shall use controlled
execution and approved budgets.

Application releases shall use versioned
and traceable artifacts.

Database migrations shall consider
backward compatibility and recovery.

Do not claim successful test execution
unless the tests were actually executed.

## Professional UI requirements

All new user-facing features must deliver professional, responsive,
accessible and consistent UI/UX. Admin Web features must follow
[Admin UI Standards](docs/design/admin-ui-standards.md).

Reuse existing design tokens and shared components. UI quality,
responsive layouts and UI regression tests are part of feature
acceptance, not deferred cosmetic work.
