import { describe, expect, expectTypeOf, it } from 'vitest';
import { defineFactory } from '../factory';

const NOW = new Date('2027-03-10T09:00:00.000Z');

/** A factory of its own for each test: what one has made is not another's. */
const customersOf = (seed: number | string = 'customers') =>
  defineFactory(seed, (faker, n) => {
    const person = faker.person();
    return {
      number: `C-${String(n).padStart(4, '0')}`,
      name: person.name,
      phone: person.mobile,
      email: person.email,
      isActive: true,
      notes: faker.maybe(() => faker.note()),
      createdAt: faker.instant(NOW, -30, 0),
    };
  });

describe('defineFactory', () => {
  it('makes one record, and numbers each it makes', () => {
    const customers = customersOf();
    const first = customers.make();
    expect(first).toMatchObject({ number: 'C-0001', isActive: true });
    expect(first.phone).toMatch(/^\+96652\d{7}$/);
    expect(customers.make().number).toBe('C-0002');
  });

  it('lays what a call says over it: the rest is made as ever', () => {
    const customers = customersOf();
    const noura = customers.make({ name: 'نورة', notes: null, organizationId: 'o1' });
    expect(noura).toMatchObject({ name: 'نورة', notes: null, organizationId: 'o1' });
    expect(noura.phone).toBe(customersOf().make().phone);
    // From what was made of it.
    const known = customers.make((_faker, i, made) => ({ key: `${made.number}/${i}` }));
    expect(known.key).toBe('C-0002/0');
    // What was laid over stays as it was given.
    const over = Object.freeze({ isActive: false });
    expect(customers.make(over).isActive).toBe(false);
    expect(over).toEqual({ isActive: false });
  });

  it('makes many, the same laid over each or something for each', () => {
    const customers = customersOf();
    const of = customers.many(5, { organizationId: 'o1' });
    expect(of.map((c) => c.organizationId)).toEqual(Array(5).fill('o1'));
    expect(new Set(of.map((c) => c.email)).size).toBe(5);

    const listed = customers.many(3, (faker, i, made) => ({
      position: i,
      createdAt: faker.instant(NOW, i - 3, i - 2),
      label: `${made.number} ${made.name}`,
    }));
    expect(listed.map((c) => c.position)).toEqual([0, 1, 2]);
    // Its place in the call starts over, its number does not.
    expect(listed.map((c) => c.number)).toEqual(['C-0006', 'C-0007', 'C-0008']);
    expect(listed[0].createdAt.getTime()).toBeLessThan(listed[2].createdAt.getTime());
    expect(listed[1].label).toBe(`C-0007 ${listed[1].name}`);
    expect(customers.many(0)).toEqual([]);

    // A few of them by name, each of them there.
    const [noura, saad] = customers.many(2, { organizationId: 'o1' });
    expectTypeOf(saad.organizationId).toEqualTypeOf<string>();
    expect(noura.email).not.toBe(saad.email);
  });

  it('gives the same records for the same seed, from the start when told', () => {
    const customers = customersOf();
    const made = customers.many(4);
    expect(customersOf().many(4)).toEqual(made);
    expect(customersOf('others').many(4)).not.toEqual(made);
    expect(customers.many(4)).not.toEqual(made);
    // Whatever it has made before.
    expect(customers.seeded('customers').many(4)).toEqual(made);
    expect(customers.seeded(7).make().number).toBe('C-0001');
  });

  it('varies, and no variation gives what another has given', () => {
    const customers = customersOf();
    const gone = customers.with({ isActive: false });
    const vip = gone.with((_faker, i) => ({ tags: ['مميز'], place: i }));
    const all = [...customers.many(300), ...gone.many(300), ...vip.many(300)];
    expect(new Set(all.map((c) => c.email)).size).toBe(900);
    expect(new Set(all.map((c) => c.number)).size).toBe(900);
    expect(all.filter((c) => c.isActive)).toHaveLength(300);
    const [one, two] = vip.many(2, { place: 9 });
    expect(one).toMatchObject({ isActive: false, tags: ['مميز'], place: 9 });
    expect(two.number).toBe('C-0902');
    expect(vip.seeded('customers').make()).toMatchObject({ number: 'C-0001', isActive: false });
  });

  it('makes no two with the same key where each must be another', () => {
    const branches = defineFactory('branches', (faker, n) => {
      const city = faker.city();
      return {
        number: n,
        name: `فرع ${city.name}`,
        opened: new Date(faker.date('2027-03-10', 0, 2)),
      };
    });
    for (const [round, organizationId] of ['o1', 'o2'].entries()) {
      const made = branches.distinct(12, 'name', { organizationId });
      expect(new Set(made.map((b) => b.name)).size).toBe(12);
      expect(made.every((b) => b.organizationId === organizationId)).toBe(true);
      // One made again is still the same one: no number is passed over.
      expect(made.map((b) => b.number)).toEqual(
        Array.from({ length: 12 }, (_, i) => round * 12 + i + 1),
      );
    }
    const opened = branches.distinct(3, 'opened').map((b) => b.opened.toISOString().slice(8, 10));
    expect(opened.sort()).toEqual(['10', '11', '12']);
    expect(() => branches.distinct(4, 'opened')).toThrow(
      'There are not 4 with a different opened to give',
    );
    // By what is laid over it.
    const placed = branches.distinct(3, 'name', (_faker, i) => ({ place: i }));
    expect(placed.map((b) => b.place)).toEqual([0, 1, 2]);
  });

  it('makes a record of others: an order with its items', () => {
    const items = defineFactory('items', (faker) => {
      const { name, price } = faker.product();
      return { name, price, quantity: faker.int(1, 5) };
    });
    const orders = defineFactory('orders', (faker, n) => {
      const lines = items.many(faker.int(1, 4));
      return {
        number: `ORD-${n}`,
        lines,
        total: lines.reduce((sum, line) => sum + line.price * line.quantity, 0),
      };
    });
    for (const order of orders.many(20)) {
      expect(order.lines.length).toBeGreaterThan(0);
      expect(order.total).toBe(order.lines.reduce((sum, l) => sum + l.price * l.quantity, 0));
    }
  });
});

/** As Prisma writes what a table takes. */
interface InvoiceInput {
  organizationId: string;
  number: string;
  kind: 'sale' | 'return';
  status?: 'draft' | 'paid' | 'canceled';
  notes?: string | null;
  tags?: string[];
  lines: { readonly [key: string]: unknown } | readonly unknown[];
  total: bigint | number;
  createdAt?: Date | string;
}

describe('the types of a factory', () => {
  const invoices = defineFactory('invoices', (faker, n) => ({
    number: `INV-${n}`,
    kind: 'sale',
    status: faker.pick(['draft', 'paid']),
    notes: faker.maybe(() => faker.note()),
    tags: ['جديد'],
    lines: [{ name: faker.product().name, quantity: 1 }],
    total: faker.money(100, 900),
    createdAt: faker.instant(NOW, -30, 0),
  }));
  const organizationId = 'o1';

  it('are what a database takes, with nothing said twice', () => {
    expectTypeOf(invoices.make({ organizationId })).toExtend<InvoiceInput>();
    expectTypeOf(invoices.many(2, { organizationId })).toExtend<InvoiceInput[]>();
    expectTypeOf(invoices.distinct(2, 'number', { organizationId })).toExtend<InvoiceInput[]>();
    // Any other value of a field's kind: a state the recipe does not give, none, other lines.
    expectTypeOf(
      invoices.make({ organizationId, status: 'canceled', kind: 'return', notes: null }),
    ).toExtend<InvoiceInput>();
    expectTypeOf(
      invoices.make({ organizationId, tags: [], lines: [{ name: 'شاي', quantity: 2 }] }),
    ).toExtend<InvoiceInput>();
    const each = invoices.many(2, (faker, i, made) => ({
      organizationId,
      status: 'canceled',
      total: made.total * i,
      createdAt: faker.instant(NOW, -1, 0),
    }));
    expectTypeOf(each).toExtend<InvoiceInput[]>();
    const canceled = invoices.with({ status: 'canceled' }).with(() => ({ organizationId }));
    expectTypeOf(canceled.make()).toExtend<InvoiceInput>();
    expect(canceled.make().tags).toEqual(['جديد']);
    // A helper of the tests' own, that passes on what it is told.
    interface Customer {
      name: string;
      phone: string;
    }
    const people = customersOf();
    const customer = (over: Partial<Customer> = {}) => people.make(over);
    expect(customer({ name: 'سعد' }).name).toBe('سعد');
  });

  it('refuse what a field cannot hold, and what is missing', () => {
    // @ts-expect-error a number is no status
    invoices.make({ status: 5 });
    // @ts-expect-error nor is it when made for each
    invoices.many(1, () => ({ status: 5 }));
    // @ts-expect-error a text is no amount
    invoices.with({ total: '5' });
    // @ts-expect-error nothing by that name
    expect(() => invoices.distinct(2, 'nothing')).toThrow(RangeError);
    // @ts-expect-error the organization is missing
    expectTypeOf(invoices.make()).toExtend<InvoiceInput>();
    // @ts-expect-error no such status
    expectTypeOf(invoices.make({ organizationId, status: 'gone' })).toExtend<InvoiceInput>();
  });
});
