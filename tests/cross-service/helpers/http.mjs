import assert from 'node:assert/strict';

export async function request(
  baseUrl,
  path,
  { method = 'GET', token, body, headers = {} } = {},
) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
    headers: {
      Accept: 'application/json',
      ...(body !== undefined
        ? { 'Content-Type': 'application/json' }
        : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    ...(body !== undefined
      ? { body: JSON.stringify(body) }
      : {}),
  });

  const text = await response.text();

  let data;

  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }

  return {
    status: response.status,
    headers: response.headers,
    data,
  };
}

export function expectStatus(response, expected) {
  assert.equal(
    response.status,
    expected,
    `Expected HTTP ${expected}, received ${response.status}`,
  );

  return response.data;
}
