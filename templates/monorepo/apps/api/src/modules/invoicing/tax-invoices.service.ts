import { randomUUID } from 'node:crypto';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { HtmlToPdf } from '@rawasi/invoicing';
import type { ListQuery } from '@rawasi/nest-common';
import { JOB_QUEUE, type JobQueue } from '@rawasi/nest-jobs';
import {
  businessToday,
  formatMoney,
  formatSequence,
  paginated,
  zatcaQr,
  type Paginated,
} from '@rawasi/shared';
import {
  nextInChain,
  riyadhClock,
  sellerGaps,
  ZATCA_PAYMENT_MEANS,
  type ZatcaDocument,
} from '@rawasi/zatca';
import { CLOCK, type Clock } from '../../common/clock';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { pageOfHeld } from '../../common/held-list';
import type { Db } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma';
// rawasi:feature audit
import { AUDIT, type IAuditTrail } from '../audit/interfaces/audit-trail.interface';
// rawasi:end audit
// rawasi:feature webhooks
import { WEBHOOKS, type IWebhooks } from '../webhooks/interfaces/webhooks.interface';
// rawasi:end webhooks
import { TRASH, type ITrash } from '../trash/interfaces/trash.interface';
import type {
  ExemptionReasonDto,
  LookupExemptionReasonDto,
  TaxCreditNoteDto,
  TaxInvoiceDto,
  TaxInvoiceSummaryDto,
  ListTaxInvoicesDto,
  SaveTaxInvoiceDto,
} from './dto/invoice.dto';
import {
  buyerAddress,
  exemptionProblems,
  invoiceTypeOf,
  linesOf,
  totalsOf,
  type AddressInput,
  type BuyerInput,
  type Exemptions,
  type InvoiceLine,
} from './invoice-math';
import { exemptionReasons } from './exemption-reasons';
import {
  INVOICING_REPOSITORY,
  type IInvoicingRepository,
  type InvoiceRow,
} from './interfaces/invoicing.repository.interface';
import type { ITaxInvoicesService } from './interfaces/invoicing.service.interface';
import { SEND_TAX_INVOICE } from './jobs/send-invoice.job';
import { ZATCA_SUBMIT } from './jobs/zatca-submit.job';
import { INVOICE_PDF, invoicePdf } from './invoice-pdf';
import { zatcaSeller } from './seller-details';
import { ZATCA_UNITS, zatcaStep, type ZatcaUnits } from './zatca';

/** The resource in the permission catalog, and the records' kind in the activity log. */
export const TAX_INVOICES_RESOURCE = 'invoicing-invoices';
/** The number series: `INV-2027-000001`, `CRN-2027-000001`. */
export const SERIES = { invoice: 'INV', 'credit-note': 'CRN' } as const;
/** The most an invoice comes to, in halalas: the columns are 32-bit. */
const MAX_TOTAL = 2_000_000_000;

type Messages = { code: string; message: string }[];
const json = (v: unknown) => v as Prisma.InputJsonValue;

function credited(row: InvoiceRow): number {
  return row.corrections
    .filter((c) => c.status === 'issued')
    .reduce((sum, c) => sum + c.grandTotal, 0);
}

function dto(row: InvoiceRow): TaxInvoiceDto {
  const zatca = (row.zatcaErrors ?? {}) as { errors?: Messages; warnings?: Messages };
  return {
    id: row.id,
    kind: row.kind as TaxInvoiceDto['kind'],
    status: row.status as TaxInvoiceDto['status'],
    number: row.number,
    type: row.type as TaxInvoiceDto['type'],
    buyer: row.buyer as TaxInvoiceDto['buyer'],
    lines: row.lines as unknown as InvoiceLine[],
    exemptions: (row.exemptions ?? null) as TaxInvoiceDto['exemptions'],
    paymentMeans: row.paymentMeans,
    notes: row.notes,
    net: row.net,
    vatTotal: row.vatTotal,
    grandTotal: row.grandTotal,
    issuedAt: row.issuedAt,
    corrects: row.corrects,
    correctionReason: row.correctionReason,
    creditNotes: row.corrections
      .filter((c) => c.status === 'issued')
      .map(({ id, number }) => ({ id, number })),
    creditable:
      row.kind === 'invoice' && row.status === 'issued' ? row.grandTotal - credited(row) : 0,
    qr: row.qr,
    zatca: {
      status: row.zatcaStatus as TaxInvoiceDto['zatca']['status'],
      counter: row.zatcaCounter,
      errors: zatca.errors ?? [],
      warnings: zatca.warnings ?? [],
      sentAt: row.zatcaSentAt,
    },
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

const summary = (row: InvoiceRow): TaxInvoiceSummaryDto => ({
  id: row.id,
  kind: row.kind as TaxInvoiceSummaryDto['kind'],
  status: row.status as TaxInvoiceSummaryDto['status'],
  number: row.number,
  type: row.type as TaxInvoiceSummaryDto['type'],
  buyerName: (row.buyer as BuyerInput).name?.trim() || null,
  grandTotal: row.grandTotal,
  issuedAt: row.issuedAt,
  zatcaStatus: row.zatcaStatus as TaxInvoiceSummaryDto['zatcaStatus'],
  createdAt: row.createdAt,
});

/** A buyer as kept: blank parts left out. */
function cleanBuyer(buyer: SaveTaxInvoiceDto['buyer']): BuyerInput {
  const text = (v?: string | null) => v?.trim() || undefined;
  const kept: BuyerInput = {};
  const name = text(buyer.name);
  const email = text(buyer.email)?.toLowerCase();
  const vatNumber = text(buyer.vatNumber);
  const crNumber = text(buyer.crNumber);
  if (name) kept.name = name;
  if (email) kept.email = email;
  if (vatNumber) kept.vatNumber = vatNumber;
  if (crNumber) kept.crNumber = crNumber;
  const address: AddressInput = {};
  for (const key of ADDRESS_PARTS) {
    const value = text(buyer.address?.[key]);
    if (value) address[key] = value;
  }
  if (Object.keys(address).length > 0) kept.address = address;
  const id = text(buyer.identification?.id);
  if (buyer.identification && id) kept.identification = { scheme: buyer.identification.scheme, id };
  return kept;
}

/** The reasons given, blank ones left out. */
function exemptionsOf(given: SaveTaxInvoiceDto['exemptions']): Exemptions | undefined {
  const kept: Exemptions = {};
  for (const category of ['Z', 'E', 'O'] as const) {
    const e = given?.[category];
    if (e?.code.trim())
      kept[category] = {
        code: e.code.trim(),
        ...(e.reason?.trim() ? { reason: e.reason.trim() } : {}),
      };
  }
  return Object.keys(kept).length > 0 ? kept : undefined;
}

const ADDRESS_PARTS = [
  'street',
  'buildingNumber',
  'additionalNumber',
  'district',
  'city',
  'postalCode',
  'country',
] as const;

/**
 * Tax invoices and credit notes. A draft is written and changed freely; issuing numbers it from
 * the seller's series (no gaps), fixes its totals and QR and, once the seller's unit is live with
 * ZATCA, signs it in the same transaction and sends it from a job after the commit. An issued
 * document never changes: a credit note corrects it.
 */
@Injectable()
export class TaxInvoicesService implements ITaxInvoicesService {
  constructor(
    @Inject(INVOICING_REPOSITORY) private readonly repo: IInvoicingRepository,
    @Inject(ZATCA_UNITS) private readonly units: ZatcaUnits,
    @Inject(JOB_QUEUE) private readonly jobs: JobQueue,
    @Inject(CLOCK) private readonly now: Clock,
    @Inject(INVOICE_PDF) private readonly pdfRenderer: HtmlToPdf | null,
    // rawasi:feature audit
    @Inject(AUDIT) private readonly audit: IAuditTrail,
    // rawasi:end audit
    // rawasi:feature webhooks
    @Inject(WEBHOOKS) private readonly webhooks: IWebhooks,
    // rawasi:end webhooks
    @Inject(TRASH) private readonly trash: ITrash,
  ) {}
  // rawasi:feature webhooks

  onModuleInit(): void {
    this.webhooks.kind(TAX_INVOICES_RESOURCE, {
      issued: { ar: 'صدرت فاتورة', en: 'Invoice issued' },
      credited: { ar: 'صدر إشعار دائن', en: 'Credit note issued' },
    });
  }
  // rawasi:end webhooks

  async list(sellerId: string, q: ListTaxInvoicesDto): Promise<Paginated<TaxInvoiceSummaryDto>> {
    const { rows, total } = await this.repo.list(sellerId, q);
    return paginated(rows.map(summary), total, q.page, q.limit);
  }

  async get(sellerId: string, id: string): Promise<TaxInvoiceDto> {
    return dto(await this.find(sellerId, id));
  }

  exemptionReasons(q: ListQuery<LookupExemptionReasonDto>): Paginated<ExemptionReasonDto> {
    return pageOfHeld(exemptionReasons(q.category), q, {
      id: (r) => r.id,
      words: (r) => `${r.label} ${r.id}`,
    });
  }

  async create(sellerId: string, body: SaveTaxInvoiceDto): Promise<TaxInvoiceDto> {
    const row = await this.repo.create(sellerId, {
      kind: 'invoice',
      status: 'draft',
      ...this.content(body),
    });
    // rawasi:feature audit
    await this.audit.record({
      entityType: TAX_INVOICES_RESOURCE,
      entityId: row.id,
      action: 'created',
      after: { buyer: row.buyer, grandTotal: row.grandTotal },
      // rawasi:feature organizations
      scopeId: sellerId,
      // rawasi:end organizations
    });
    // rawasi:end audit
    return dto(row);
  }

  async update(sellerId: string, id: string, body: SaveTaxInvoiceDto): Promise<TaxInvoiceDto> {
    const before = await this.draft(sellerId, id);
    const row = await this.repo.update(sellerId, id, this.content(body));
    // rawasi:feature audit
    await this.audit.record({
      entityType: TAX_INVOICES_RESOURCE,
      entityId: id,
      action: 'updated',
      before: { buyer: before.buyer, lines: before.lines, grandTotal: before.grandTotal },
      after: { buyer: row.buyer, lines: row.lines, grandTotal: row.grandTotal },
      // rawasi:feature organizations
      scopeId: sellerId,
      // rawasi:end organizations
    });
    // rawasi:end audit
    return dto(row);
  }

  async remove(sellerId: string, id: string): Promise<void> {
    const before = await this.draft(sellerId, id);
    await this.trash.remove(
      {
        type: TAX_INVOICES_RESOURCE,
        model: 'InvoicingInvoice',
        id,
        title: (before.buyer as BuyerInput).name?.trim() || formatMoney(before.grandTotal, 'ar'),
        // rawasi:feature organizations
        organizationId: sellerId,
        // rawasi:end organizations
      },
      (tx) => this.repo.delete(sellerId, id, tx),
    );
    // rawasi:feature audit
    await this.audit.record({
      entityType: TAX_INVOICES_RESOURCE,
      entityId: id,
      action: 'deleted',
      before: { buyer: before.buyer, grandTotal: before.grandTotal },
      // rawasi:feature organizations
      scopeId: sellerId,
      // rawasi:end organizations
    });
    // rawasi:end audit
  }

  async issue(sellerId: string, id: string, actorId: string | null): Promise<TaxInvoiceDto> {
    const row = await this.repo.issuing(sellerId, async (tx) => {
      const draft = await this.repo.find(sellerId, id, tx);
      if (!draft) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Invoice not found');
      if (draft.status !== 'draft')
        throw AppError.conflict(ERROR_CODES.INVOICING_NOT_DRAFT, 'This invoice is issued already');
      return this.stamp(sellerId, draft, actorId, tx);
    });
    return this.issued(sellerId, row);
  }

  async creditNote(
    sellerId: string,
    id: string,
    body: TaxCreditNoteDto,
    actorId: string | null,
  ): Promise<TaxInvoiceDto> {
    const row = await this.repo.issuing(sellerId, async (tx) => {
      const invoice = await this.repo.find(sellerId, id, tx);
      if (!invoice) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Invoice not found');
      if (invoice.kind !== 'invoice' || invoice.status !== 'issued')
        throw AppError.conflict(
          ERROR_CODES.INVOICING_NOT_CREDITABLE,
          'A credit note corrects an issued invoice',
        );
      const lines = body.lines ? linesOf(body.lines) : (invoice.lines as unknown as InvoiceLine[]);
      const buyer = invoice.buyer as BuyerInput;
      // The invoice's reasons, for the categories this note's lines have.
      const exemptions = exemptionsOf(
        Object.fromEntries(
          Object.entries((invoice.exemptions ?? {}) as Exemptions).filter(([c]) =>
            lines.some((l) => l.vatCategory === c),
          ),
        ),
      );
      this.checkExemptions(lines, exemptions, buyer);
      const totals = totalsOf(lines);
      const left = invoice.grandTotal - credited(invoice);
      if (totals.grandTotal > left)
        throw AppError.of(
          HttpStatus.CONFLICT,
          ERROR_CODES.INVOICING_CREDIT_TOO_LARGE,
          'The credit notes would come to more than the invoice',
          { meta: { left } },
        );
      const draft = await this.repo.create(
        sellerId,
        {
          kind: 'credit-note',
          status: 'draft',
          type: invoice.type,
          buyer: json(buyer),
          lines: json(lines),
          ...(exemptions ? { exemptions: json(exemptions) } : {}),
          paymentMeans: invoice.paymentMeans,
          net: totals.net,
          vatTotal: totals.vatTotal,
          grandTotal: totals.grandTotal,
          correctsId: invoice.id,
          correctionReason: body.reason.trim(),
        },
        tx,
      );
      return this.stamp(sellerId, draft, actorId, tx);
    });
    return this.issued(sellerId, row);
  }

  async resend(sellerId: string, id: string): Promise<TaxInvoiceDto> {
    const row = await this.find(sellerId, id);
    if (row.zatcaStatus !== 'pending')
      throw AppError.conflict(
        ERROR_CODES.INVOICING_NOT_PENDING,
        'Only a document waiting for ZATCA is sent again',
      );
    await this.jobs.enqueue(ZATCA_SUBMIT, { sellerId, invoiceId: row.id }, { dedupeKey: row.id });
    return dto(row);
  }

  async pdf(sellerId: string, id: string): Promise<{ name: string; pdf: Uint8Array }> {
    const row = await this.issuedOne(sellerId, id);
    if (!this.pdfRenderer)
      throw AppError.of(
        HttpStatus.SERVICE_UNAVAILABLE,
        ERROR_CODES.INVOICING_PDF_UNAVAILABLE,
        'No Chromium for PDFs (PDF_CHROMIUM_PATH): print it from the web app',
      );
    const seller = await this.repo.seller(sellerId);
    return {
      name: `${row.number}.pdf`,
      pdf: await invoicePdf(row, seller!, this.pdfRenderer),
    };
  }

  async send(sellerId: string, id: string, email?: string): Promise<{ email: string }> {
    const row = await this.issuedOne(sellerId, id);
    const to = email?.trim().toLowerCase() || (row.buyer as BuyerInput).email;
    if (!to)
      throw AppError.of(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.INVOICING_NO_EMAIL,
        'Give an address to send it to',
        { field: 'email' },
      );
    await this.jobs.enqueue(SEND_TAX_INVOICE, { sellerId, invoiceId: row.id, email: to });
    return { email: to };
  }

  /** An issued document, or why not. */
  private async issuedOne(sellerId: string, id: string): Promise<InvoiceRow> {
    const row = await this.find(sellerId, id);
    if (row.status !== 'issued')
      throw AppError.conflict(ERROR_CODES.INVOICING_NOT_ISSUED, 'Issue it first');
    return row;
  }

  async xml(sellerId: string, id: string): Promise<{ name: string; xml: string }> {
    const row = await this.find(sellerId, id);
    if (!row.zatcaXml)
      throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'This document was not signed for ZATCA');
    return { name: `${row.number ?? row.id}.xml`, xml: row.zatcaXml };
  }

  /** A draft's content from the form: its lines, totals and type worked out here. */
  private content(body: SaveTaxInvoiceDto) {
    const buyer = cleanBuyer(body.buyer);
    const lines = linesOf(body.lines);
    const exemptions = exemptionsOf(body.exemptions);
    this.checkExemptions(lines, exemptions, buyer);
    const totals = totalsOf(lines);
    if (totals.grandTotal > MAX_TOTAL)
      throw AppError.of(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.VALIDATION_ERROR,
        'An invoice comes to at most 20,000,000 SAR',
        { field: 'lines' },
      );
    return {
      type: invoiceTypeOf(buyer),
      buyer: json(buyer),
      lines: json(lines),
      exemptions: exemptions ? json(exemptions) : Prisma.DbNull,
      paymentMeans: body.paymentMeans ?? ZATCA_PAYMENT_MEANS.cash,
      notes: body.notes?.trim() || null,
      net: totals.net,
      vatTotal: totals.vatTotal,
      grandTotal: totals.grandTotal,
    };
  }

  private checkExemptions(
    lines: InvoiceLine[],
    exemptions: Exemptions | undefined,
    buyer: BuyerInput,
  ) {
    const [problem] = exemptionProblems(lines, exemptions, buyer);
    if (problem)
      throw AppError.of(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.INVOICING_EXEMPTION_INVALID,
        'Each untaxed VAT category needs ZATCA’s reason for it',
        { field: problem.field, meta: { reason: problem.reason } },
      );
  }

  /**
   * Issues a draft inside `issuing`: its number, its time, its QR, and once the unit is live its
   * place in the chain, signature and signed XML.
   */
  private async stamp(
    sellerId: string,
    draft: InvoiceRow,
    actorId: string | null,
    tx: Db,
  ): Promise<InvoiceRow> {
    const seller = zatcaSeller(await this.repo.seller(sellerId, tx));
    const gaps = sellerGaps(seller);
    if (gaps.length > 0)
      throw AppError.of(
        HttpStatus.UNPROCESSABLE_ENTITY,
        ERROR_CODES.INVOICING_SELLER_INCOMPLETE,
        'Fill in the seller’s legal details before issuing',
        { meta: { gaps } },
      );
    const issuedAt = this.now();
    const year = businessToday(issuedAt).slice(0, 4);
    const series = SERIES[draft.kind as keyof typeof SERIES];
    const number = formatSequence(series, await this.repo.nextNumber(sellerId, series, year, tx), {
      year: Number(year),
    });
    const unit = this.units(sellerId, tx);
    if (!(await unit.isLive())) {
      return this.repo.update(
        sellerId,
        draft.id,
        {
          status: 'issued',
          number,
          issuedAt,
          issuedById: actorId,
          zatcaStatus: 'off',
          qr: zatcaQr({
            sellerName: seller.name,
            vatNumber: seller.vatNumber,
            timestamp: issuedAt,
            totalWithVat: draft.grandTotal,
            vatTotal: draft.vatTotal,
          }),
        },
        tx,
      );
    }
    const buyer = draft.buyer as BuyerInput;
    const { counter, previousHash } = nextInChain(await this.repo.lastSigned(sellerId, tx));
    const clock = riyadhClock(issuedAt);
    const uuid = randomUUID();
    const standard = draft.type === 'standard';
    const corrects = draft.correctsId ? await this.repo.find(sellerId, draft.correctsId, tx) : null;
    const doc: ZatcaDocument = {
      kind: draft.kind === 'credit-note' ? 'CREDIT_NOTE' : 'INVOICE',
      type: standard ? 'STANDARD' : 'SIMPLIFIED',
      number,
      uuid,
      counter,
      previousHash,
      issueDate: clock.date,
      issueTime: clock.time,
      currency: 'SAR',
      seller: { ...seller, address: seller.address! },
      buyer: standard
        ? {
            name: buyer.name ?? '',
            vatNumber: buyer.vatNumber ?? null,
            crNumber: buyer.crNumber ?? null,
            address: buyerAddress(buyer),
            identification: buyer.identification ?? null,
          }
        : buyer.identification
          ? {
              name: buyer.name ?? '',
              vatNumber: null,
              address: null,
              identification: buyer.identification,
            }
          : null,
      corrects: corrects
        ? { number: corrects.number ?? '', reason: draft.correctionReason ?? '' }
        : null,
      paymentMeans: draft.paymentMeans,
      lines: (draft.lines as unknown as InvoiceLine[]).map((l) => ({
        name: l.name,
        quantity: l.quantity,
        net: l.net,
        vatRate: l.vatRate,
        vatCategory: l.vatCategory,
      })),
      ...(draft.exemptions ? { exemptions: draft.exemptions as Exemptions } : {}),
      vatTotal: draft.vatTotal,
      grandTotal: draft.grandTotal,
    };
    const signed = await zatcaStep(() => unit.sign(doc));
    return this.repo.update(
      sellerId,
      draft.id,
      {
        status: 'issued',
        number,
        issuedAt,
        issuedById: actorId,
        qr: signed.qr,
        zatcaUuid: uuid,
        zatcaCounter: counter,
        zatcaHash: signed.invoiceHash,
        zatcaXml: signed.xml,
        zatcaStatus: 'pending',
      },
      tx,
    );
  }

  /** After the commit: the document goes to ZATCA, and the log says it was issued. */
  private async issued(sellerId: string, row: InvoiceRow): Promise<TaxInvoiceDto> {
    if (row.zatcaStatus === 'pending')
      await this.jobs.enqueue(ZATCA_SUBMIT, { sellerId, invoiceId: row.id }, { dedupeKey: row.id });
    // The buyer gets it by email when the invoice names their address.
    const email = (row.buyer as BuyerInput).email;
    if (email)
      await this.jobs.enqueue(
        SEND_TAX_INVOICE,
        { sellerId, invoiceId: row.id, email },
        { dedupeKey: `${row.id}:${email}` },
      );
    // rawasi:feature audit
    await this.audit.record({
      entityType: TAX_INVOICES_RESOURCE,
      entityId: row.correctsId ?? row.id,
      action: 'custom',
      description: `${row.kind === 'credit-note' ? 'credit note' : 'issued'} ${row.number ?? ''}`,
      metadata: { invoiceId: row.id, grandTotal: row.grandTotal },
      // rawasi:feature organizations
      scopeId: sellerId,
      // rawasi:end organizations
    });
    // rawasi:end audit
    // rawasi:feature webhooks
    await this.webhooks.happened(
      TAX_INVOICES_RESOURCE,
      row.kind === 'credit-note' ? 'credited' : 'issued',
      {
        // rawasi:feature organizations
        scopeId: sellerId,
        // rawasi:end organizations
        once: row.id,
        data: {
          ...{ id: row.id, number: row.number, correctsId: row.correctsId },
          ...{ net: row.net, vatTotal: row.vatTotal, grandTotal: row.grandTotal },
        },
      },
    );
    // rawasi:end webhooks
    return dto(row);
  }

  private async find(sellerId: string, id: string): Promise<InvoiceRow> {
    const row = await this.repo.find(sellerId, id);
    if (!row) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Invoice not found');
    return row;
  }

  private async draft(sellerId: string, id: string): Promise<InvoiceRow> {
    const row = await this.find(sellerId, id);
    if (row.status !== 'draft')
      throw AppError.conflict(
        ERROR_CODES.INVOICING_NOT_DRAFT,
        'An issued invoice never changes: correct it with a credit note',
      );
    return row;
  }
}
