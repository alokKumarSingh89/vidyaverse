import { ConflictException } from '@nestjs/common';

import {
  CurriculumPublicationAuditAction,
  CurriculumStatus,
} from '../../../generated/prisma/enums.js';

export function resolvePublicationAuditAction(
  status: CurriculumStatus,
): CurriculumPublicationAuditAction {
  switch (status) {
    case CurriculumStatus.IN_REVIEW:
      return CurriculumPublicationAuditAction.SUBMITTED_FOR_REVIEW;

    case CurriculumStatus.APPROVED:
      return CurriculumPublicationAuditAction.APPROVED;

    case CurriculumStatus.CHANGES_REQUESTED:
      return CurriculumPublicationAuditAction.CHANGES_REQUESTED;

    case CurriculumStatus.DRAFT:
      return CurriculumPublicationAuditAction.REOPENED;

    case CurriculumStatus.PUBLISHED:
      return CurriculumPublicationAuditAction.PUBLISHED;

    case CurriculumStatus.ARCHIVED:
      return CurriculumPublicationAuditAction.ARCHIVED;

    default:
      throw new ConflictException('Unsupported publication audit action');
  }
}
