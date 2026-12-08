import { ServiceUnavailableException } from '@nestjs/common';

export function getStepUpSecret(): Buffer {
  const value = process.env.STEP_UP_HMAC_KEY;

  if (!value || !/^[a-fA-F0-9]{64}$/.test(value)) {
    throw new ServiceUnavailableException(
      'Administrator verification is unavailable',
    );
  }

  return Buffer.from(value, 'hex');
}
