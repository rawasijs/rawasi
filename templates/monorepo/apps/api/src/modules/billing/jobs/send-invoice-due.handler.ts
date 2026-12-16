import { Inject, Injectable, Logger } from '@nestjs/common';
import { HandlesJob, type JobContext, type JobHandler } from '@rawasi/nest-jobs';
import { Notifier } from '@rawasi/notify';
import { formatMoney, isLocale } from '@rawasi/shared';
import { ENV, type Env } from '../../../config/env';
import { TEMPLATES } from '../../../notify/templates';
import { USERS_SERVICE, type IUsersService } from '../../users/interfaces/users.service.interface';
import { BillingRepository } from '../billing.repository';
import { SEND_INVOICE_DUE, type SendInvoiceDueData } from './send-invoice-due.job';

/**
 * Tells the subscriber, by email, that an invoice waits for payment, with the link to their
 * subscription page. Nothing is sent once it is paid or void, or when the person is gone.
 */
@Injectable()
@HandlesJob(SEND_INVOICE_DUE)
export class SendInvoiceDueHandler implements JobHandler<SendInvoiceDueData> {
  private readonly logger = new Logger(SendInvoiceDueHandler.name);

  constructor(
    private readonly billing: BillingRepository,
    @Inject(USERS_SERVICE) private readonly users: IUsersService,
    private readonly notifier: Notifier,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async handle({ invoiceId }: SendInvoiceDueData, ctx: JobContext): Promise<void> {
    const invoice = await this.billing.findInvoice(invoiceId);
    if (invoice?.status !== 'open') return;
    const person = await this.users.get(invoice.subscriberId).catch(() => null);
    if (!person) return;
    const locale = isLocale(person.locale) ? person.locale : 'ar';
    const [sent] = await this.notifier.notify({
      templateKey: TEMPLATES.invoiceDue.key,
      recipient: { userId: person.id, locale, email: person.email },
      vars: {
        app: this.env.APP_NAME,
        amount: formatMoney(invoice.total, locale),
        link: `${this.env.APP_URL}/subscription`,
      },
      channels: ['email'],
    });
    if (sent?.status !== 'sent')
      this.logger.warn(`${ctx.name} #${ctx.id}: the email was not sent (${sent?.reason ?? '-'})`);
  }
}
