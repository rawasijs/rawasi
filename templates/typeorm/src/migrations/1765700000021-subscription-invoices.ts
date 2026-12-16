import type { MigrationInterface, QueryRunner } from 'typeorm';

/** One table: subscription_invoices. */
export class CreateSubscriptionInvoices1765700000021 implements MigrationInterface {
  name = 'CreateSubscriptionInvoices1765700000021';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE subscription_invoices (
  id uuid PRIMARY KEY,
  subscription_id uuid NOT NULL CONSTRAINT subscription_invoices_subscription_fk REFERENCES subscriptions(id) ON DELETE CASCADE,
  subscriber_id text NOT NULL,
  reason text NOT NULL,
  lines jsonb NOT NULL,
  total bigint NOT NULL,
  vat bigint NOT NULL,
  status text NOT NULL,
  payment_id text,
  payment_reference jsonb,
  attempts integer NOT NULL DEFAULT 0,
  attention text,
  created_at timestamptz NOT NULL,
  paid_at timestamptz
)`);
    await q.query(
      `CREATE INDEX subscription_invoices_open_idx ON subscription_invoices (subscription_id, status, created_at)`,
    );
    await q.query(
      `CREATE INDEX subscription_invoices_subscriber_idx ON subscription_invoices (subscriber_id, created_at)`,
    );
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE subscription_invoices`);
  }
}
