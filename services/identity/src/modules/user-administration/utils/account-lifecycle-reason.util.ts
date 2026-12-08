import { BadRequestException } from '@nestjs/common';

import { USER_ADMINISTRATION_POLICY } from '../constants/user-administration.constants.js';

export function normalizeAccountLifecycleReason(value: unknown): string {
  if (typeof value !== 'string') {
    throw new BadRequestException(
      'A valid account lifecycle reason is required',
    );
  }

  const reason = value.trim().normalize('NFC');

  const length = Array.from(reason).length;

  const { minReasonLength, maxReasonLength } =
    USER_ADMINISTRATION_POLICY.suspension;

  if (
    length < minReasonLength ||
    length > maxReasonLength ||
    /[\u0000-\u001F\u007F-\u009F]/u.test(reason) ||
    /[\uD800-\uDFFF]/u.test(reason)
  ) {
    throw new BadRequestException(
      'Account lifecycle reason must contain 10 to 500 valid characters',
    );
  }

  return reason;
}
