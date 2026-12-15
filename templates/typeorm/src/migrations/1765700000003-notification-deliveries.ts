import type { MigrationInterface, QueryRunner } from 'typeorm';

/** One table: notification_deliveries. */
export class CreateNotificationDeliveries1765700000003 implements MigrationInterface {
  name = 'CreateNotificationDeliveries1765700000003';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE notification_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel text NOT NULL,
  template_key text NOT NULL,
  recipient text NOT NULL,
  provider text NOT NULL,
  status text NOT NULL,
  reason text,
  retriable boolean,
  provider_message_id text,
  at timestamptz NOT NULL
)`);
    await q.query(`CREATE INDEX notification_deliveries_at_idx ON notification_deliveries (at)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE notification_deliveries`);
  }
}
