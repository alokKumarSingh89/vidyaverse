import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';

import { CurriculumLockRepository } from './repositories/curriculum-lock.repository.js';

import { CurriculumCloningRepository } from './repositories/curriculum-cloning.repository.js';

import { CurriculumTransactionService } from './services/curriculum-transaction.service.js';

import { CurriculumHierarchyService } from './services/curriculum-hierarchy.service.js';

import { ConceptPrerequisiteService } from './services/concept-prerequisite.service.js';

import { CurriculumCloningService } from './services/curriculum-cloning.service.js';

import { AuthorizationModule } from '../authorization/authorization.module.js';

import { CurriculumCloningController } from './controllers/curriculum-cloning.controller.js';

import { CurriculumHierarchyController } from './controllers/curriculum-hierarchy.controller.js';

import { ConceptPrerequisiteController } from './controllers/concept-prerequisite.controller.js';

import { CurriculumAuthoringController } from './controllers/curriculum-authoring.controller.js';

import { CurriculumAuthoringService } from './services/curriculum-authoring.service.js';

@Module({
  controllers: [
    CurriculumAuthoringController,
    CurriculumCloningController,
    CurriculumHierarchyController,
    ConceptPrerequisiteController,
  ],

  imports: [AuthorizationModule, DatabaseModule],

  providers: [
    CurriculumAuthoringService,
    CurriculumLockRepository,
    CurriculumTransactionService,
    CurriculumHierarchyService,
    ConceptPrerequisiteService,
    CurriculumCloningRepository,
    CurriculumCloningService,
  ],

  exports: [
    CurriculumAuthoringService,
    CurriculumLockRepository,
    CurriculumTransactionService,
    CurriculumHierarchyService,
    ConceptPrerequisiteService,
    CurriculumCloningService,
  ],
})
export class CurriculumVersionModule {}
