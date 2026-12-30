import { Module } from '@nestjs/common';
import { SENDING_SERVICE } from './interfaces/sending.service.interface';
import { checkMailHost, MAIL_HOST_CHECK } from './mail-host';
import { SendingController } from './sending.controller';
import { SendingService } from './sending.service';
import { SendingTester } from './sending.tester';

/** Email and SMS set from the admin (`SendingSettings`, which the senders read) and tried there. */
@Module({
  controllers: [SendingController],
  providers: [
    { provide: SENDING_SERVICE, useClass: SendingService },
    { provide: MAIL_HOST_CHECK, useValue: checkMailHost },
    SendingTester,
  ],
})
export class SendingModule {}
