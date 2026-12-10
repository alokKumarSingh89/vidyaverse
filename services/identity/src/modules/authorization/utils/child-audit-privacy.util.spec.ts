import { describe, expect, it } from 'vitest';

import {
  buildAccountLifecycleAuditPrivacyFilter,
  buildSecurityAuditPrivacyFilter,
} from './child-audit-privacy.util.js';

describe('Child audit privacy filters', () => {
  const firstChild = '11111111-1111-4111-8111-111111111111';

  const secondChild = '22222222-2222-4222-8222-222222222222';

  const children = [firstChild, secondChild];

  describe('account lifecycle audit', () => {
    it('does not restrict queries when no child profiles exist', () => {
      expect(buildAccountLifecycleAuditPrivacyFilter([])).toEqual({});
    });

    it('excludes protected children as actors and targets', () => {
      expect(buildAccountLifecycleAuditPrivacyFilter(children)).toEqual({
        AND: [
          {
            actorUserId: {
              notIn: children,
            },
          },
          {
            targetUserId: {
              notIn: children,
            },
          },
        ],
      });
    });

    it('does not mutate the supplied identifiers', () => {
      const input = Object.freeze([...children]);

      buildAccountLifecycleAuditPrivacyFilter(input);

      expect(input).toEqual(children);
    });

    it('copies protected identifiers into the filter', () => {
      const input = [...children];

      const filter = buildAccountLifecycleAuditPrivacyFilter(input);

      input.push('another-child');

      expect(filter).toEqual({
        AND: [
          {
            actorUserId: {
              notIn: children,
            },
          },
          {
            targetUserId: {
              notIn: children,
            },
          },
        ],
      });
    });
  });

  describe('security audit', () => {
    it('does not restrict queries when no child profiles exist', () => {
      expect(buildSecurityAuditPrivacyFilter([])).toEqual({});
    });

    it('excludes protected actors and targets while preserving system actors', () => {
      expect(buildSecurityAuditPrivacyFilter(children)).toEqual({
        AND: [
          {
            OR: [
              {
                actorUserId: null,
              },
              {
                actorUserId: {
                  notIn: children,
                },
              },
            ],
          },
          {
            targetUserId: {
              notIn: children,
            },
          },
        ],
      });
    });

    it('does not mutate the supplied identifiers', () => {
      const input = Object.freeze([...children]);

      buildSecurityAuditPrivacyFilter(input);

      expect(input).toEqual(children);
    });

    it('copies protected identifiers into the filter', () => {
      const input = [...children];

      const filter = buildSecurityAuditPrivacyFilter(input);

      input.push('another-child');

      expect(filter).toEqual({
        AND: [
          {
            OR: [
              {
                actorUserId: null,
              },
              {
                actorUserId: {
                  notIn: children,
                },
              },
            ],
          },
          {
            targetUserId: {
              notIn: children,
            },
          },
        ],
      });
    });
  });
});
