import { Module } from '@nestjs/common';
import { ENV, type Env } from '../../config/env';
import { storageDriver } from '../../storage/storage-driver';
import { AttachmentsController } from './attachments.controller';
import { AttachmentsRepository } from './attachments.repository';
import { AttachmentsService } from './attachments.service';
import { ATTACHMENTS_REPOSITORY } from './interfaces/attachments.repository.interface';
import {
  ATTACHMENTS_SERVICE,
  ATTACHMENTS_STORAGE,
} from './interfaces/attachments.service.interface';

@Module({
  controllers: [AttachmentsController],
  providers: [
    { provide: ATTACHMENTS_REPOSITORY, useClass: AttachmentsRepository },
    { provide: ATTACHMENTS_SERVICE, useClass: AttachmentsService },
    { provide: ATTACHMENTS_STORAGE, inject: [ENV], useFactory: (env: Env) => storageDriver(env) },
  ],
})
export class AttachmentsModule {}
