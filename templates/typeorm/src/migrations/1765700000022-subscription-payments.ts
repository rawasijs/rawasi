import type { MigrationInterface, QueryRunner } from 'typeorm';

/** One table: subscription_payments. */
export class CreateSubscriptionPayments1765700000022 implements MigrationInterface {
  name = 'CreateSubscriptionPayments1765700000022';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE subscription_payments (
  id text PRIMARY KEY,
  invoice_id uuid NOT NULL CONSTRAINT subscription_payments_invoice_fk REFERENCES subscription_invoices(id) ON DELETE CASCADE,
  kind text NOT NULL,
  outcome text NOT NULL,
  reference jsonb,
  created_at timestamptz NOT NULL
)`);
    await q.query(
      `CREATE INDEX subscription_payments_invoice_idx ON subscription_payments (invoice_id)`,
    );
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE subscription_payments`);
  }
}
