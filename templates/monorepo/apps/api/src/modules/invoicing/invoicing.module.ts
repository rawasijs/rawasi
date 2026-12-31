import { Module } from '@nestjs/common';
import { SecretBox } from '@rawasi/server';
import { CLOCK, type Clock } from '../../common/clock';
import { PrismaService } from '../../database/prisma.service';
import { TaxInvoicesController } from './tax-invoices.controller';
import { TaxInvoicesService } from './tax-invoices.service';
import { InvoicingRepository } from './invoicing.repository';
import { INVOICING_REPOSITORY } from './interfaces/invoicing.repository.interface';
import {
  TAX_INVOICES_SERVICE,
  INVOICING_SETTINGS_SERVICE,
} from './interfaces/invoicing.service.interface';
import { SendTaxInvoiceHandler } from './jobs/send-invoice.handler';
import { ZatcaSubmitHandler } from './jobs/zatca-submit.handler';
import { INVOICE_PDF } from './invoice-pdf';
import { PdfRenderer } from '@rawasi/pdf';
import { ENV, type Env } from '../../config/env';
// rawasi:feature payment-links
import { InvoicePayments } from './invoice-payments';
// rawasi:end payment-links
import { InvoicingSettingsController } from './settings.controller';
import { InvoicingSettingsService } from './settings.service';
import { ZATCA_UNITS, zatcaUnits } from './zatca';

@Module({
  controllers: [TaxInvoicesController, InvoicingSettingsController],
  providers: [
    { provide: INVOICING_REPOSITORY, useClass: InvoicingRepository },
    { provide: TAX_INVOICES_SERVICE, useClass: TaxInvoicesService },
    { provide: INVOICING_SETTINGS_SERVICE, useClass: InvoicingSettingsService },
    {
      provide: ZATCA_UNITS,
      inject: [PrismaService, SecretBox, CLOCK],
      useFactory: (prisma: PrismaService, secrets: SecretBox, now: Clock) =>
        zatcaUnits(prisma, secrets, now),
    },
    {
      // One browser for every PDF, started on the first one; none without Chromium.
      provide: INVOICE_PDF,
      inject: [ENV],
      useFactory: (env: Env) =>
        env.PDF_CHROMIUM_PATH
          ? new PdfRenderer({ executablePath: env.PDF_CHROMIUM_PATH, args: ['--no-sandbox'] })
          : null,
    },
    ZatcaSubmitHandler,
    SendTaxInvoiceHandler,
    // rawasi:feature payment-links
    // Asked for and paid from a link.
    InvoicePayments,
    // rawasi:end payment-links
  ],
  // Other modules issue invoices through it (a booking paid): never by writing the tables.
  exports: [TAX_INVOICES_SERVICE],
})
export class InvoicingModule {}
