import { ConflictException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import { GuardianConsentAction } from '../../../generated/prisma/enums.js';

import {
  CONSENT_TRANSITION,
  resolveConsentTransition,
} from './guardian-consent-policy.util.js';

describe('resolveConsentTransition', () => {
  it('allows an initial declaration', () => {
    expect(resolveConsentTransition(null, GuardianConsentAction.DECLARED)).toBe(
      CONSENT_TRANSITION.APPEND,
    );
  });

  it('treats repeated declaration as unchanged', () => {
    expect(
      resolveConsentTransition(
        GuardianConsentAction.DECLARED,
        GuardianConsentAction.DECLARED,
      ),
    ).toBe(CONSENT_TRANSITION.UNCHANGED);
  });

  it('allows withdrawal after declaration', () => {
    expect(
      resolveConsentTransition(
        GuardianConsentAction.DECLARED,
        GuardianConsentAction.WITHDRAWN,
      ),
    ).toBe(CONSENT_TRANSITION.APPEND);
  });

  it('treats repeated withdrawal as unchanged', () => {
    expect(
      resolveConsentTransition(
        GuardianConsentAction.WITHDRAWN,
        GuardianConsentAction.WITHDRAWN,
      ),
    ).toBe(CONSENT_TRANSITION.UNCHANGED);
  });

  it('allows declaration after withdrawal', () => {
    expect(
      resolveConsentTransition(
        GuardianConsentAction.WITHDRAWN,
        GuardianConsentAction.DECLARED,
      ),
    ).toBe(CONSENT_TRANSITION.APPEND);
  });

  it('rejects withdrawal without a previous declaration', () => {
    expect(() =>
      resolveConsentTransition(null, GuardianConsentAction.WITHDRAWN),
    ).toThrow(ConflictException);
  });

  it('rejects an unsupported requested action', () => {
    expect(() =>
      resolveConsentTransition(null, 'INVALID' as GuardianConsentAction),
    ).toThrow(ConflictException);
  });
});
