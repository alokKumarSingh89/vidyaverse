import { Inject, Injectable } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import {
  CurriculumStatus,
  CurriculumPublicationAuditAction,
} from '../../../generated/prisma/enums.js';

import { PublicationAuditRepository } from '../repositories/publication-audit.repository.js';

import { resolvePublicationAuditAction } from './publication-audit-action.util.js';

interface PublicationTransitionAuditInput {
  readonly curriculumId: string;
  readonly curriculumVersionId: string;
  readonly actorUserId: string;
  readonly operationId: string;
  readonly previousStatus: CurriculumStatus;
  readonly resultingStatus: CurriculumStatus;
}

interface SupersededVersionAuditInput {
  readonly curriculumId: string;
  readonly curriculumVersionId: string;
  readonly replacementVersionId: string;
  readonly actorUserId: string;
  readonly operationId: string;
}

@Injectable()
export class PublicationAuditService {
  constructor(
    @Inject(PublicationAuditRepository)
    private readonly repository: PublicationAuditRepository,
  ) {}

  async recordTransition(
    tx: Prisma.TransactionClient,
    input: PublicationTransitionAuditInput,
  ): Promise<void> {
    await this.repository.append(tx, {
      ...input,
      action: resolvePublicationAuditAction(input.resultingStatus),
    });
  }

  async recordSuperseded(
    tx: Prisma.TransactionClient,
    input: SupersededVersionAuditInput,
  ): Promise<void> {
    await this.repository.append(tx, {
      ...input,
      action: CurriculumPublicationAuditAction.SUPERSEDED,
      previousStatus: CurriculumStatus.PUBLISHED,
      resultingStatus: CurriculumStatus.ARCHIVED,
    });
  }
}
