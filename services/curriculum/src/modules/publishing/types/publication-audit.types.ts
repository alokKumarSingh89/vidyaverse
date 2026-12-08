import type {
  CurriculumPublicationAuditAction,
  CurriculumStatus,
} from '../../../generated/prisma/enums.js';

export interface RecordPublicationAuditInput {
  readonly curriculumId: string;
  readonly curriculumVersionId: string;
  readonly actorUserId: string;
  readonly operationId: string;
  readonly action: CurriculumPublicationAuditAction;
  readonly previousStatus: CurriculumStatus;
  readonly resultingStatus: CurriculumStatus;
  readonly replacementVersionId?: string;
}
