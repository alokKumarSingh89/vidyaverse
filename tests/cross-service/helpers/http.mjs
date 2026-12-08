import assert from 'node:assert/strict';

export async function request(baseUrl, path, { method = 'GET', token, body, headers = {} } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
    headers: {
      Accept: 'application/json',
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  const text = await response.text();

  let data;

  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }

  return {
    method,
    path,
    status: response.status,
    headers: response.headers,
    data,
  };
}

export function expectStatus(response, expected) {
  const retryAfter = response.headers.get('retry-after');

  const details = [
    `${response.method} ${response.path}`,
    `Expected HTTP ${expected}`,
    `Received HTTP ${response.status}`,
    ...(retryAfter ? [`Retry-After: ${retryAfter}`] : []),
  ].join(' | ');

  assert.equal(response.status, expected, details);

  return response.data;
}
