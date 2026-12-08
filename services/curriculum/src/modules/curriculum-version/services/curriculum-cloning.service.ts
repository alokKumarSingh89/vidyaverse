import { Inject, Injectable } from '@nestjs/common';

import { CurriculumTransactionService } from './curriculum-transaction.service.js';

import { CurriculumCloningRepository } from '../repositories/curriculum-cloning.repository.js';

import { normalizeCloneInput } from '../utils/clone-input.util.js';

import { assertCurriculumCloneable } from '../utils/clone-policy.util.js';

import type {
  CloneCurriculumVersionInput,
  CloneCurriculumVersionResult,
} from '../types/curriculum-cloning.types.js';

@Injectable()
export class CurriculumCloningService {
  constructor(
    @Inject(CurriculumTransactionService)
    private readonly transactions: CurriculumTransactionService,

    @Inject(CurriculumCloningRepository)
    private readonly repository: CurriculumCloningRepository,
  ) {}

  async clone(input: CloneCurriculumVersionInput): Promise<CloneCurriculumVersionResult> {
    const normalized = normalizeCloneInput(input);

    return this.transactions.execute(normalized.sourceVersionId, async (tx, version) => {
      assertCurriculumCloneable(version.status);

      return this.repository.clone(tx, normalized);
    });
  }
}
