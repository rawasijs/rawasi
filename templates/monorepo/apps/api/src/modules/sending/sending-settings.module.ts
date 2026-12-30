import { Global, Module } from '@nestjs/common';
import { SENDING_REPOSITORY } from './interfaces/sending.repository.interface';
import { SendingSettings } from './sending-settings';
import { SendingRepository } from './sending.repository';

/** What the senders ask before each message (`SendingSettings`), everywhere. */
@Global()
@Module({
  providers: [{ provide: SENDING_REPOSITORY, useClass: SendingRepository }, SendingSettings],
  exports: [SendingSettings, SENDING_REPOSITORY],
})
export class SendingSettingsModule {}
