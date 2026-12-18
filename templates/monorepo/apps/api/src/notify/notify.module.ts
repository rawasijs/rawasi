import { Global, Module } from '@nestjs/common';
import { Notifier, type EmailSender, type SmsSender } from '@rawasi/notify';
import { CLOCK, type Clock } from '../common/clock';
import { ENV, type Env } from '../config/env';
// rawasi:feature notifications
import { PrismaService } from '../database/prisma.service';
import {
  preferencesOf,
  PrismaDeliveryLog,
  PrismaInAppNotifications,
} from '../modules/notifications/notification-stores';
// rawasi:end notifications
import { emailSender, smsSender } from './senders';
import { TEMPLATES } from './templates';

/** The email and SMS providers: inject them to read what a test "sent" (`LogSender.sent`). */
export const EMAIL_SENDER = Symbol('EMAIL_SENDER');
export const SMS_SENDER = Symbol('SMS_SENDER');

/**
 * Messages to people (`Notifier` from @rawasi/notify): a template, a recipient, the channels.
 * Sending never throws: each attempt comes back as a record (`status: 'sent' | 'failed' | …`).
 */
@Global()
@Module({
  providers: [
    { provide: EMAIL_SENDER, inject: [ENV], useFactory: emailSender },
    { provide: SMS_SENDER, inject: [ENV], useFactory: smsSender },
    {
      provide: Notifier,
      inject: [
        ENV,
        EMAIL_SENDER,
        SMS_SENDER,
        CLOCK,
        // rawasi:feature notifications
        PrismaService,
        // rawasi:end notifications
      ],
      useFactory: (
        env: Env,
        email: EmailSender,
        sms: SmsSender,
        now: Clock,
        // rawasi:feature notifications
        db: PrismaService,
        // rawasi:end notifications
      ) =>
        new Notifier({
          templates: Object.values(TEMPLATES),
          email,
          sms,
          layout: { brandName: env.APP_NAME },
          now,
          // rawasi:feature notifications
          // The bell, the log of every attempt (masked), and what each person turned off.
          inApp: new PrismaInAppNotifications(db),
          log: new PrismaDeliveryLog(db),
          allows: preferencesOf(db),
          // rawasi:end notifications
        }),
    },
  ],
  exports: [Notifier, EMAIL_SENDER, SMS_SENDER],
})
export class NotifyModule {}
