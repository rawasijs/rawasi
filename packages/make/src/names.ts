/** Every spelling of a resource the generated files need, from one name like `invoice-items`. */
export interface Names {
  /** `invoice-items`: route, folder, file prefix and permission resource. */
  kebab: string;
  /** `invoiceItems`: the key in `PERMISSIONS`. */
  camel: string;
  /** `InvoiceItems`: class prefix (`InvoiceItemsService`). */
  pascal: string;
  /** `INVOICE_ITEMS`: token prefix (`INVOICE_ITEMS_SERVICE`). */
  constant: string;
  /** `invoice_items`: the table. */
  table: string;
  /** `InvoiceItem`: the Prisma model and DTO names (`CreateInvoiceItemDto`). */
  model: string;
  /** `invoiceItem`: the Prisma client delegate (`prisma.invoiceItem`). */
  modelCamel: string;
  /** `Invoice items`: the English label. */
  title: string;
}

const KEBAB = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

const words = (kebab: string) => kebab.split('-');
const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);

/** `categories` → `category`, `boxes` → `box`, `items` → `item`; else unchanged. */
export function singularize(word: string): string {
  if (/[^aeiou]ies$/.test(word)) return word.slice(0, -3) + 'y';
  // classes, statuses, buses, addresses → drop "es"; leases, houses, warehouses, cases → drop
  // "s" below. Anything else irregular: --singular.
  if (/ouses$/.test(word)) return word.slice(0, -1);
  if (/(?:ss|us|x|z|ch|sh)es$/.test(word)) return word.slice(0, -2);
  if (/[^su]s$/.test(word)) return word.slice(0, -1);
  return word;
}

/**
 * `resource` is the plural, kebab-case (`invoices`, `invoice-items`), as routes and permissions
 * use it. `singular` overrides the guess for irregular words (`people` → `person`).
 */
export function names(resource: string, singular?: string): Names {
  if (!KEBAB.test(resource))
    throw new Error(`"${resource}" must be kebab-case and plural, like invoices or invoice-items`);
  const w = words(resource);
  const last = w.at(-1)!;
  const one = singular ?? [...w.slice(0, -1), singularize(last)].join('-');
  if (!KEBAB.test(one)) throw new Error(`"${one}" must be kebab-case`);
  if (one === resource)
    throw new Error(`Cannot tell the singular of "${resource}": pass --singular`);
  const pascal = w.map(cap).join('');
  const model = words(one).map(cap).join('');
  return {
    kebab: resource,
    camel: pascal.charAt(0).toLowerCase() + pascal.slice(1),
    pascal,
    constant: w.join('_').toUpperCase(),
    table: w.join('_'),
    model,
    modelCamel: model.charAt(0).toLowerCase() + model.slice(1),
    title: cap(w.join(' ')),
  };
}
