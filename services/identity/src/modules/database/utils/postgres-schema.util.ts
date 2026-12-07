export interface PostgresSchemaConfiguration {
  readonly connectionString: string;
  readonly schema: string;
  readonly options: string;
}

export function resolvePostgresSchema(
  connectionString: string,
): PostgresSchemaConfiguration {
  const url = new URL(connectionString);

  if (url.protocol !== 'postgresql:' && url.protocol !== 'postgres:') {
    throw new Error('Invalid PostgreSQL protocol');
  }

  const schema = url.searchParams.get('schema') ?? 'public';

  if (!/^[a-z_][a-z0-9_]{0,62}$/.test(schema)) {
    throw new Error('Invalid PostgreSQL schema');
  }

  url.searchParams.delete('schema');

  if (url.searchParams.has('options')) {
    throw new Error('Custom PostgreSQL connection options are not supported');
  }

  return {
    connectionString: url.toString(),
    schema,
    options: `-c search_path=${schema}`,
  };
}
