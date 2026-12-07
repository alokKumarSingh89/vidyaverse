import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';

import { UserAdministrationRepository } from './repositories/user-administration.repository.js';

@Module({
  imports: [DatabaseModule],

  providers: [UserAdministrationRepository],

  exports: [UserAdministrationRepository],
})
export class UserAdministrationModule {}
