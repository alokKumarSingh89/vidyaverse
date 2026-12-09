# Academic Catalog Integrity

## Ownership

The Curriculum service owns the academic catalog and its
PostgreSQL database.

The Identity service owns roles, permissions, authentication
and session invalidation.

Admin Web consumes authorized Curriculum service APIs.

## Authorization

Each academic resource has independent read, create, update
and delete permissions.

Super Admin delegates permissions through Identity role
permission management.

Frontend visibility is not a substitute for backend authorization.

## Academic relationships

Academic relationships are immutable after creation.

Program courses derive their academic program from the
selected academic term.

Subjects must belong to the authority that owns the program.

Specializations must belong to the selected academic program.

Active courses require active academic ancestors.

## Deletion

Academic catalog records use protected hard deletion.

Referenced records must not be permanently deleted.

Curriculum publication history must be preserved.

User soft deletion is handled separately by Identity.

## Transaction coordination

Catalog mutations and curriculum creation share a PostgreSQL
transaction-level advisory lock.

Namespace: 1447641922
Key: 1

The lock must be acquired before reading relationship state
or checking dependencies.

Transactions must remain short.

Do not execute external network requests while holding the lock.

## Permission changes

Permission changes must invalidate affected authentication
contexts according to Identity security policy.

The academic catalog corrective migration invalidates existing
Super Admin sessions once.

## Verification

Required verification includes:

- DTO and form validation tests.
- Academic relationship validation tests.
- PostgreSQL advisory lock integration tests.
- Concurrent curriculum creation and catalog mutation tests.
- HTTP authorization tests for each CRUD permission.
- Protected deletion integration tests.
- Responsive Admin Web regression tests.

## Scalability

The shared catalog lock prioritizes consistency over concurrent
catalog write throughput.

Read-only catalog operations do not acquire the mutation lock.

If catalog write volume grows significantly, evaluate narrower
aggregate-level locking with a consistent lock acquisition order.

Course lookup preloading is a temporary bounded implementation.
Large catalogs require server-side searchable pagination.
