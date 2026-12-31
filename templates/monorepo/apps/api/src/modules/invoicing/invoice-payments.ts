import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import {
  PAYMENT_LINKS,
  type IPaymentLinks,
} from '../payment-links/interfaces/payment-links.interface';
import type { BuyerInput } from './invoice-math';
import {
  INVOICING_REPOSITORY,
  type IInvoicingRepository,
} from './interfaces/invoicing.repository.interface';

/** An issued invoice, paid by its buyer from a link: what it comes to, less what was credited. */
@Injectable()
export class InvoicePayments implements OnModuleInit {
  constructor(
    @Inject(PAYMENT_LINKS) private readonly links: IPaymentLinks,
    @Inject(INVOICING_REPOSITORY) private readonly invoices: IInvoicingRepository,
  ) {}

  onModuleInit(): void {
    this.links.kind('invoicing-invoices', {
      label: { ar: 'فاتورة ضريبية', en: 'Tax invoice' },
      permission: 'invoicing-invoices:view',
      page: (id) => `/invoicing/${id}`,
      read: async ({ scopeId, subjectId }) => {
        const invoice = await this.invoices.find(scopeId, subjectId);
        if (invoice?.kind !== 'invoice' || invoice.status !== 'issued') return null;
        const buyer = invoice.buyer as BuyerInput;
        const credited = invoice.corrections
          .filter((c) => c.status === 'issued')
          .reduce((sum, c) => sum + c.grandTotal, 0);
        return {
          payerName: buyer.name?.trim() || invoice.number!,
          payerEmail: buyer.email ?? null,
          description: `فاتورة ${invoice.number}`,
          amount: invoice.grandTotal - credited,
        };
      },
    });
  }
}
