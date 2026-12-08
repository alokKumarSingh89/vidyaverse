cat > docs/operations/identity-user-administration-runbook.md <<'EOF'

# Identity User Administration Runbook

## Purpose

Provide controlled administrative account management,
session invalidation and lifecycle auditing.

## Infrastructure

- PostgreSQL
- Redis
- Identity Service
- Database-backed authorization
- RSA-signed access tokens

## Development startup

```sh
pnpm infra:up
pnpm --filter @vidyaverse/identity dev
```
