import { Module } from '@nestjs/common';

import { AuthenticationModule } from '../authentication/authentication.module.js';

import { CurriculumPermissionGuard } from './guards/curriculum-permission.guard.js';

@Module({
  imports: [AuthenticationModule],

  providers: [CurriculumPermissionGuard],

  exports: [AuthenticationModule, CurriculumPermissionGuard],
})
export class AuthorizationModule {}
