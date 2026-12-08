#!/usr/bin/env bash

set -euo pipefail

CONTAINER="${1:?Provide the PostgreSQL container name}"

IMAGE="$(docker inspect --format '{{.Config.Image}}' "$CONTAINER")"

case "$IMAGE" in
  postgres:*) ;;
  *)
    echo "Expected a local PostgreSQL container"
    exit 1
    ;;
esac

docker exec -i "$CONTAINER" sh -ec '
  psql \
    -v ON_ERROR_STOP=1 \
    -U "$POSTGRES_USER" \
    -d postgres
' <<'SQL'
SELECT format('CREATE DATABASE %I', name)
FROM (
  VALUES
    ('curriculum_db'),
    ('curriculum_test_db')
) AS databases(name)
WHERE NOT EXISTS (
  SELECT 1
  FROM pg_database
  WHERE datname = databases.name
)
\gexec

SELECT datname
FROM pg_database
WHERE datname IN (
  'curriculum_db',
  'curriculum_test_db'
)
ORDER BY datname;
SQL
