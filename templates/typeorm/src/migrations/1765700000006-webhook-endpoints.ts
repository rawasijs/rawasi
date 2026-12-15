import type { MigrationInterface, QueryRunner } from 'typeorm';

/** One table: webhook_endpoints. */
export class CreateWebhookEndpoints1765700000006 implements MigrationInterface {
  name = 'CreateWebhookEndpoints1765700000006';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE webhook_endpoints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scope_id text,
  url text NOT NULL,
  secret_sealed text NOT NULL,
  events text[] NOT NULL,
  paused boolean NOT NULL DEFAULT false,
  paused_reason text,
  consecutive_failures integer NOT NULL DEFAULT 0,
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
)`);
    await q.query(`CREATE INDEX webhook_endpoints_scope_idx ON webhook_endpoints (scope_id)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE webhook_endpoints`);
  }
}
