import { Injectable } from '@nestjs/common';
import {
  LogSender,
  maskRecipient,
  NotifyError,
  renderEmail,
  renderText,
  type EmailSender,
  type SmsSender,
} from '@rawasi/notify';
import type { Env } from '../../config/env';
import { ConsoleSender, emailSender, smsSender } from '../../notify/senders';
import { TEMPLATES } from '../../notify/templates';
// rawasi:feature billing
import { gatewayFor, gatewayKeys } from '../../payments/gateway';
// rawasi:end billing
import { check, type Check } from './common/checks';
// rawasi:feature billing
import { hintsOf, tryGateway } from './common/gateway';
// rawasi:end billing
import type { ServiceName } from './common/services';

/** Who tries it: the message goes to them, never to someone else. */
export interface Trying {
  email: string;
  mobile: string | null;
  locale: 'ar' | 'en';
}

/** Tries some settings, saved or not yet: a message goes to whoever tries them. */
@Injectable()
export class IntegrationTester {
  /** A test puts its own in their place. */
  senders: { email: (env: Env) => EmailSender; sms: (env: Env) => SmsSender } = {
    email: emailSender,
    sms: smsSender,
  };

  test(service: ServiceName, env: Env, me: Trying): Promise<Check> {
    // rawasi:feature billing
    if (service === 'payments') return this.payments(env);
    // rawasi:end billing
    return service === 'email' ? this.email(env, me) : this.sms(env, me);
  }

  private async email(env: Env, me: Trying): Promise<Check> {
    if (env.EMAIL_DRIVER === 'none') return check('fail', 'OFF');
    const { subject, html, text } = renderEmail(
      TEMPLATES.integrationTest.email,
      { app: env.APP_NAME },
      me.locale,
      { brandName: env.APP_NAME },
    );
    return this.sent(
      this.senders.email(env),
      { to: me.email, subject, html, text },
      check('ok', 'EMAIL_SENT', { to: maskRecipient(me.email) }),
    );
  }

  private async sms(env: Env, me: Trying): Promise<Check> {
    if (env.SMS_DRIVER === 'none') return check('warn', 'OFF');
    if (!me.mobile) return check('warn', 'MOBILE_MISSING');
    const body = renderText(TEMPLATES.integrationTest.sms.body[me.locale], { app: env.APP_NAME });
    return this.sent(
      this.senders.sms(env),
      { to: me.mobile, body },
      check('ok', 'SMS_SENT', { to: maskRecipient(me.mobile) }),
    );
  }

  // rawasi:feature billing
  private async payments(env: Env): Promise<Check> {
    if (env.PAYMENT_DRIVER === 'none') return check('warn', 'OFF');
    return tryGateway(gatewayFor(env), hintsOf(env.PAYMENT_DRIVER, gatewayKeys(env)));
  }

  // rawasi:end billing
  private async sent<T>(
    sender: { provider: string; send(message: T): Promise<unknown> },
    message: T,
    done: Check,
  ): Promise<Check> {
    try {
      await sender.send(message);
    } catch (e) {
      // The provider's own reason: `NotifyError` never holds the message or a key.
      if (!(e instanceof NotifyError)) throw e;
      return check('fail', 'SEND_FAILED', { said: e.reason });
    }
    return sender instanceof LogSender || sender instanceof ConsoleSender
      ? check('warn', 'PRETEND')
      : done;
  }
}
