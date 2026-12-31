import type { Db } from '../../../database/prisma.service';
import type { InvoicingInvoice, InvoicingSeller, Prisma } from '../../../generated/prisma';
import type { ListTaxInvoicesDto } from '../dto/invoice.dto';

export const INVOICING_REPOSITORY = Symbol('INVOICING_REPOSITORY');

export type InvoiceRow = InvoicingInvoice & {
  corrects: { id: string; number: string | null } | null;
  corrections: { id: string; number: string | null; status: string; grandTotal: number }[];
};
export type SellerRow = InvoicingSeller;
export type SellerChanges = Partial<Omit<InvoicingSeller, 'id' | 'updatedAt'>>;
export type InvoiceData = Omit<Prisma.InvoicingInvoiceUncheckedCreateInput, 'id' | 'sellerId'>;

/** Every query names the seller: one seller never reads another's. */
export interface IInvoicingRepository {
  /**
   * Runs `work` in a transaction holding the seller's lock: one issue at a time per seller. All
   * `work` reads and writes goes through `tx`: a query of its own would ask the pool for a second
   * connection while others, waiting for the lock, hold the rest.
   */
  issuing<T>(sellerId: string, work: (tx: Db) => Promise<T>): Promise<T>;

  seller(sellerId: string, tx?: Db): Promise<SellerRow | null>;
  saveSeller(sellerId: string, changes: SellerChanges): Promise<SellerRow>;

  list(sellerId: string, q: ListTaxInvoicesDto): Promise<{ rows: InvoiceRow[]; total: number }>;
  find(sellerId: string, id: string, tx?: Db): Promise<InvoiceRow | null>;
  create(sellerId: string, data: InvoiceData, tx?: Db): Promise<InvoiceRow>;
  update(sellerId: string, id: string, data: Partial<InvoiceData>, tx?: Db): Promise<InvoiceRow>;
  delete(sellerId: string, id: string, db?: Db): Promise<void>;

  /** The next number of a series in a period (gapless: inside `issuing`). */
  nextNumber(sellerId: string, series: string, period: string, tx: Db): Promise<number>;
  /** Where a person's messages go: the one who issued a document ZATCA rejected. */
  person(userId: string): Promise<{ id: string; email: string; locale: string } | null>;
  /** The seller's last signed document: where the ZATCA chain goes on from. */
  lastSigned(
    sellerId: string,
    tx: Db,
  ): Promise<{ counter: number; invoiceHash: string | null } | null>;
}
