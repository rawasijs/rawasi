import type { MigrationInterface, QueryRunner } from 'typeorm';

/** One table: webhook_deliveries. */
export class CreateWebhookDeliveries1765700000007 implements MigrationInterface {
  name = 'CreateWebhookDeliveries1765700000007';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE webhook_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  endpoint_id uuid NOT NULL CONSTRAINT webhook_deliveries_endpoint_fk REFERENCES webhook_endpoints(id) ON DELETE CASCADE,
  event text NOT NULL,
  data jsonb NOT NULL,
  scope_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  attempts integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz,
  status text NOT NULL DEFAULT 'retrying',
  last_status_code integer,
  last_error text,
  duration_ms integer
)`);
    await q.query(
      `CREATE INDEX webhook_deliveries_due_idx ON webhook_deliveries (status, next_attempt_at)`,
    );
    await q.query(
      `CREATE INDEX webhook_deliveries_endpoint_idx ON webhook_deliveries (endpoint_id, created_at)`,
    );
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE webhook_deliveries`);
  }
}
