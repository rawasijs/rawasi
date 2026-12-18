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
import { ZatcaSubmitHandler } from './jobs/zatca-submit.handler';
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
    ZatcaSubmitHandler,
  ],
  // Other modules issue invoices through it (a booking paid): never by writing the tables.
  exports: [TAX_INVOICES_SERVICE],
})
export class InvoicingModule {}
