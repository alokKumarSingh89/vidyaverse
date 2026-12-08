export async function readBoundedJson(response: Response, maximumBytes: number): Promise<unknown> {
  const contentType = response.headers.get('content-type') ?? '';

  if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
    throw new Error('Invalid response content type');
  }

  if (!response.body) {
    throw new Error('Response body unavailable');
  }

  const reader = response.body.getReader();

  const chunks: Uint8Array[] = [];

  let size = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      size += value.byteLength;

      if (size > maximumBytes) {
        throw new Error('Response exceeds size limit');
      }

      chunks.push(value);
    }

    const buffer = Buffer.concat(chunks, size);

    const text = new TextDecoder('utf-8', {
      fatal: true,
    }).decode(buffer);

    return JSON.parse(text) as unknown;
  } finally {
    try {
      await reader.cancel();
    } catch {
      // Preserve the original error.
    }

    reader.releaseLock();
  }
}
