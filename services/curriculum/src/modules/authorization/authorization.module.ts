import { Module } from '@nestjs/common';

import { CurriculumPermissionGuard } from './guards/curriculum-permission.guard.js';

@Module({
  providers: [CurriculumPermissionGuard],

  exports: [CurriculumPermissionGuard],
})
export class AuthorizationModule {}
