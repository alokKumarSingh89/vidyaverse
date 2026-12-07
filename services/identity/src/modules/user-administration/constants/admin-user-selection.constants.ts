import type { Prisma } from '../../../generated/prisma/client.js';

export const ADMIN_USER_SUMMARY_SELECT = {
  id: true,

  email: true,

  displayName: true,

  status: true,

  emailVerifiedAt: true,

  createdAt: true,

  updatedAt: true,

  roles: {
    select: {
      role: {
        select: {
          code: true,

          name: true,
        },
      },
    },
  },
} as const satisfies Prisma.UserSelect;

export const ADMIN_USER_DETAILS_SELECT = {
  ...ADMIN_USER_SUMMARY_SELECT,

  credential: {
    select: {
      id: true,
    },
  },
} as const satisfies Prisma.UserSelect;

export type AdminUserSummaryRecord = Prisma.UserGetPayload<{
  select: typeof ADMIN_USER_SUMMARY_SELECT;
}>;

export type AdminUserDetailsRecord = Prisma.UserGetPayload<{
  select: typeof ADMIN_USER_DETAILS_SELECT;
}>;
