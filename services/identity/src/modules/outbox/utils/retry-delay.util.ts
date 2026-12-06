import { OUTBOX_POLICY } from '../constants/outbox.constants.js';

export function calculateRetryDelay(
  attempt: number,
  random: () => number = Math.random,
): number {
  if (!Number.isSafeInteger(attempt) || attempt < 1) {
    throw new RangeError('Retry attempt must be a positive integer');
  }

  const exponentialDelay = Math.min(
    OUTBOX_POLICY.maximumRetryDelayMs,
    OUTBOX_POLICY.initialRetryDelayMs * Math.pow(2, attempt - 1),
  );

  const randomValue = random();

  if (!Number.isFinite(randomValue) || randomValue < 0 || randomValue >= 1) {
    throw new RangeError('Random value must be between 0 and 1');
  }

  const halfDelay = exponentialDelay / 2;

  return Math.floor(halfDelay + randomValue * halfDelay);
}
