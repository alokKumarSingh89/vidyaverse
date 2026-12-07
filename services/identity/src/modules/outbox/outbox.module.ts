import { Module } from '@nestjs/common';

import { ConfigModule } from '@nestjs/config';

import { DatabaseModule } from '../database/database.module.js';

import { EmailModule } from '../email/email.module.js';

import { OutboxEncryptionService } from './services/outbox-encryption.service.js';

import { OutboxService } from './services/outbox.service.js';

import { OutboxWorkerService } from './services/outbox-worker.service.js';

import { PasswordResetDeliveryService } from './services/password-reset-delivery.service.js';

@Module({
  imports: [ConfigModule, DatabaseModule, EmailModule],

  providers: [
    OutboxEncryptionService,
    OutboxService,
    OutboxWorkerService,
    PasswordResetDeliveryService,
  ],

  exports: [OutboxService],
})
export class OutboxModule {}
