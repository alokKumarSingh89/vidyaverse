import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';

import { CurriculumLockRepository } from './repositories/curriculum-lock.repository.js';

import { CurriculumCloningRepository } from './repositories/curriculum-cloning.repository.js';

import { CurriculumTransactionService } from './services/curriculum-transaction.service.js';

import { CurriculumHierarchyService } from './services/curriculum-hierarchy.service.js';

import { ConceptPrerequisiteService } from './services/concept-prerequisite.service.js';

import { CurriculumCloningService } from './services/curriculum-cloning.service.js';

@Module({
  imports: [DatabaseModule],

  providers: [
    CurriculumLockRepository,
    CurriculumTransactionService,
    CurriculumHierarchyService,
    ConceptPrerequisiteService,
    CurriculumCloningRepository,
    CurriculumCloningService,
  ],

  exports: [
    CurriculumLockRepository,
    CurriculumTransactionService,
    CurriculumHierarchyService,
    ConceptPrerequisiteService,
    CurriculumCloningService,
  ],
})
export class CurriculumVersionModule {}
