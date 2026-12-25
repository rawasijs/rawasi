import type { ListQuery } from '@rawasi/nest-common';
import type { Paginated } from '@rawasi/shared';
import type {
  ExemptionReasonDto,
  LookupExemptionReasonDto,
  TaxCreditNoteDto,
  TaxInvoiceDto,
  TaxInvoiceSummaryDto,
  ListTaxInvoicesDto,
  SaveTaxInvoiceDto,
} from '../dto/invoice.dto';
import type {
  ConfigureZatcaDto,
  InvoicingSellerDto,
  UpdateInvoicingSellerDto,
  ZatcaStateDto,
} from '../dto/settings.dto';

export const TAX_INVOICES_SERVICE = Symbol('TAX_INVOICES_SERVICE');
export const INVOICING_SETTINGS_SERVICE = Symbol('INVOICING_SETTINGS_SERVICE');

/** Tax invoices and credit notes: drafts, issuing, corrections, ZATCA. */
export interface ITaxInvoicesService {
  list(sellerId: string, q: ListTaxInvoicesDto): Promise<Paginated<TaxInvoiceSummaryDto>>;
  get(sellerId: string, id: string): Promise<TaxInvoiceDto>;
  /** Why a category's lines carry no VAT: ZATCA's reasons, for a picker. */
  exemptionReasons(q: ListQuery<LookupExemptionReasonDto>): Paginated<ExemptionReasonDto>;
  create(sellerId: string, dto: SaveTaxInvoiceDto): Promise<TaxInvoiceDto>;
  update(sellerId: string, id: string, dto: SaveTaxInvoiceDto): Promise<TaxInvoiceDto>;
  remove(sellerId: string, id: string): Promise<void>;
  issue(sellerId: string, id: string, actorId: string | null): Promise<TaxInvoiceDto>;
  creditNote(
    sellerId: string,
    id: string,
    dto: TaxCreditNoteDto,
    actorId: string | null,
  ): Promise<TaxInvoiceDto>;
  /** A document still waiting for ZATCA, sent again (after the job gave up). */
  resend(sellerId: string, id: string): Promise<TaxInvoiceDto>;
  /** An issued document's PDF, in Arabic and English. */
  pdf(sellerId: string, id: string): Promise<{ name: string; pdf: Uint8Array }>;
  /** Emails an issued document (to `email`, or the buyer's), its PDF attached. */
  send(sellerId: string, id: string, email?: string): Promise<{ email: string }>;
  /** The signed XML (ZATCA's own once cleared). */
  xml(sellerId: string, id: string): Promise<{ name: string; xml: string }>;
}

/** The seller's legal details and its ZATCA unit. */
export interface IInvoicingSettingsService {
  seller(sellerId: string): Promise<InvoicingSellerDto>;
  updateSeller(sellerId: string, dto: UpdateInvoicingSellerDto): Promise<InvoicingSellerDto>;
  zatca(sellerId: string): Promise<ZatcaStateDto>;
  configureZatca(sellerId: string, dto: ConfigureZatcaDto): Promise<ZatcaStateDto>;
  connectZatca(sellerId: string, otp: string): Promise<ZatcaStateDto>;
  renewZatca(sellerId: string, otp: string): Promise<ZatcaStateDto>;
  testZatca(sellerId: string): Promise<ZatcaStateDto>;
}
