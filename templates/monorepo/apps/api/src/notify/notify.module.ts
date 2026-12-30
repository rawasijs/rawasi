import { Global, Module } from '@nestjs/common';
import { Notifier, type EmailSender, type SmsSender } from '@rawasi/notify';
// rawasi:feature notifications
import { ExpoPush, LogSender, type PushSender } from '@rawasi/notify';
// rawasi:end notifications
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
// rawasi:feature accounts
import { IntegrationSettings } from '../modules/integrations/integration-settings';
import { IntegrationSettingsModule } from '../modules/integrations/integration-settings.module';
import { ChosenEmail, ChosenSms } from './senders';
// rawasi:end accounts
import { emailSender, smsSender } from './senders';
import { TEMPLATES } from './templates';

/** The email and SMS providers: inject them to read what a test "sent" (`LogSender.sent`). */
export const EMAIL_SENDER = Symbol('EMAIL_SENDER');
export const SMS_SENDER = Symbol('SMS_SENDER');
// rawasi:feature notifications
/** The phones' push sender (`PUSH_DRIVER`): a test reads what it "sent". */
export const PUSH_SENDER = Symbol('PUSH_SENDER');
// rawasi:end notifications

/**
 * Messages to people (`Notifier` from @rawasi/notify): a template, a recipient, the channels.
 * Sending never throws: each attempt comes back as a record (`status: 'sent' | 'failed' | …`).
 */
@Global()
@Module({
  // rawasi:feature accounts
  // The providers the staff set in the admin, before the server's own.
  imports: [IntegrationSettingsModule],
  // rawasi:end accounts
  providers: [
    { provide: EMAIL_SENDER, inject: [ENV], useFactory: emailSender },
    { provide: SMS_SENDER, inject: [ENV], useFactory: smsSender },
    // rawasi:feature notifications
    {
      provide: PUSH_SENDER,
      inject: [ENV],
      useFactory: (env: Env): PushSender =>
        env.PUSH_DRIVER === 'log'
          ? new LogSender()
          : new ExpoPush(env.EXPO_ACCESS_TOKEN ? { accessToken: env.EXPO_ACCESS_TOKEN } : {}),
    },
    // rawasi:end notifications
    {
      provide: Notifier,
      inject: [
        ENV,
        EMAIL_SENDER,
        SMS_SENDER,
        CLOCK,
        // rawasi:feature notifications
        PrismaService,
        PUSH_SENDER,
        // rawasi:end notifications
        // rawasi:feature accounts
        IntegrationSettings,
        // rawasi:end accounts
      ],
      useFactory: (
        env: Env,
        email: EmailSender,
        sms: SmsSender,
        now: Clock,
        // rawasi:feature notifications
        db: PrismaService,
        push: PushSender,
        // rawasi:end notifications
        // rawasi:feature accounts
        settings: IntegrationSettings,
        // rawasi:end accounts
      ) => {
        // rawasi:feature accounts
        email = new ChosenEmail(settings, email);
        sms = new ChosenSms(settings, sms);
        // rawasi:end accounts
        return new Notifier({
          templates: Object.values(TEMPLATES),
          email,
          sms,
          layout: { brandName: env.APP_NAME },
          now,
          ...(env.SMS_MAX_SEGMENTS ? { smsMaxSegments: env.SMS_MAX_SEGMENTS } : {}),
          // rawasi:feature notifications
          // The bell, the log of every attempt (masked), and what each person turned off.
          // Each in-app notification goes to the person's phones too (Expo's push service).
          inApp: new PrismaInAppNotifications(db, push),
          log: new PrismaDeliveryLog(db),
          allows: preferencesOf(db),
          // rawasi:end notifications
        });
      },
    },
  ],
  exports: [
    Notifier,
    EMAIL_SENDER,
    SMS_SENDER,
    // rawasi:feature notifications
    PUSH_SENDER,
    // rawasi:end notifications
  ],
})
export class NotifyModule {}
