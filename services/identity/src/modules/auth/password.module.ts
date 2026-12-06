import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { PasswordService } from './services/password.service.js';
import { HashConcurrencyService } from './services/hash-concurrency.service.js';

@Module({
  imports: [ConfigModule],

  providers: [HashConcurrencyService, PasswordService],

  exports: [HashConcurrencyService, PasswordService],
})
export class PasswordModule {}
