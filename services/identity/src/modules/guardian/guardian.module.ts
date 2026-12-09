import { Module } from '@nestjs/common';

import { AuthorizationModule } from '../authorization/authorization.module.js';

import { GuardianAuthorizationService } from './services/guardian-authorization.service.js';
import { ChildProfileCreationService } from './services/child-profile-creation.service.js';
import { GuardianChildrenController } from './controllers/guardian-children.controller.js';

@Module({
  imports: [AuthorizationModule],
  controllers: [GuardianChildrenController],
  providers: [GuardianAuthorizationService, ChildProfileCreationService],
  exports: [GuardianAuthorizationService],
})
export class GuardianModule {}
