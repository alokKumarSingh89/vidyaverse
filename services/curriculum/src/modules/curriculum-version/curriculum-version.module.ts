import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';

import { CurriculumLockRepository } from './repositories/curriculum-lock.repository.js';

import { CurriculumTransactionService } from './services/curriculum-transaction.service.js';

import { CurriculumHierarchyService } from './services/curriculum-hierarchy.service.js';

import { ConceptPrerequisiteService } from './services/concept-prerequisite.service.js';

@Module({
  imports: [DatabaseModule],

  providers: [
    CurriculumLockRepository,
    CurriculumTransactionService,
    CurriculumHierarchyService,
    ConceptPrerequisiteService,
  ],

  exports: [
    CurriculumLockRepository,
    CurriculumTransactionService,
    CurriculumHierarchyService,
    ConceptPrerequisiteService,
  ],
})
export class CurriculumVersionModule {}
