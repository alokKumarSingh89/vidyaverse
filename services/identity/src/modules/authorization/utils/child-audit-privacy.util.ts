import type { Prisma } from '../../../generated/prisma/client.js';

export function buildAccountLifecycleAuditPrivacyFilter(
  childUserIds: readonly string[],
): Prisma.AccountLifecycleAuditEventWhereInput {
  if (childUserIds.length === 0) {
    return {};
  }

  return {
    AND: [
      {
        actorUserId: {
          notIn: [...childUserIds],
        },
      },
      {
        targetUserId: {
          notIn: [...childUserIds],
        },
      },
    ],
  };
}

export function buildSecurityAuditPrivacyFilter(
  childUserIds: readonly string[],
): Prisma.SecurityAuditEventWhereInput {
  if (childUserIds.length === 0) {
    return {};
  }

  return {
    AND: [
      {
        OR: [
          {
            actorUserId: null,
          },
          {
            actorUserId: {
              notIn: [...childUserIds],
            },
          },
        ],
      },
      {
        targetUserId: {
          notIn: [...childUserIds],
        },
      },
    ],
  };
}
