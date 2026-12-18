import { Inject, Injectable, Logger } from '@nestjs/common';
import { HandlesJob, type JobContext, type JobHandler } from '@rawasi/nest-jobs';
import { Notifier } from '@rawasi/notify';
import { formatMoney, isLocale } from '@rawasi/shared';
import { ENV, type Env } from '../../../config/env';
import { TEMPLATES } from '../../../notify/templates';
import {
  ORGANIZATIONS_SERVICE,
  type IOrganizationsService,
} from '../../organizations/interfaces/organizations.service.interface';
import { BillingRepository } from '../billing.repository';
import { SEND_INVOICE_DUE, type SendInvoiceDueData } from './send-invoice-due.job';

/**
 * Tells the organization's owners, by email, that an invoice waits for payment, with the link to
 * its subscription page. Nothing is sent once it is paid or void, or when the organization is gone.
 */
@Injectable()
@HandlesJob(SEND_INVOICE_DUE)
export class SendInvoiceDueHandler implements JobHandler<SendInvoiceDueData> {
  private readonly logger = new Logger(SendInvoiceDueHandler.name);

  constructor(
    private readonly billing: BillingRepository,
    @Inject(ORGANIZATIONS_SERVICE) private readonly organizations: IOrganizationsService,
    private readonly notifier: Notifier,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async handle({ invoiceId }: SendInvoiceDueData, ctx: JobContext): Promise<void> {
    const invoice = await this.billing.findInvoice(invoiceId);
    if (invoice?.status !== 'open') return;
    const organization = await this.organizations.get(invoice.subscriberId).catch(() => null);
    if (!organization) return;
    for (const owner of await this.organizations.owners(organization.id)) {
      const locale = isLocale(owner.locale) ? owner.locale : 'ar';
      const [sent] = await this.notifier.notify({
        templateKey: TEMPLATES.invoiceDue.key,
        recipient: {
          locale,
          email: owner.email,
          // rawasi:feature notifications
          userId: owner.id,
          // rawasi:end notifications
        },
        vars: {
          app: this.env.APP_NAME,
          organization: organization.name,
          amount: formatMoney(invoice.total, locale),
          link: `${this.env.APP_URL}/subscription`,
        },
        channels: [
          'email',
          // rawasi:feature notifications
          'in_app',
          // rawasi:end notifications
        ],
        subject: { type: 'billing-invoice', id: invoice.id },
      });
      if (sent?.status !== 'sent')
        this.logger.warn(`${ctx.name} #${ctx.id}: an email was not sent (${sent?.reason ?? '-'})`);
    }
  }
}
