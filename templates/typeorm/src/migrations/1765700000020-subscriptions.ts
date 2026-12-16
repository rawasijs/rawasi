import type { MigrationInterface, QueryRunner } from 'typeorm';

/** One table: subscriptions. */
export class CreateSubscriptions1765700000020 implements MigrationInterface {
  name = 'CreateSubscriptions1765700000020';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE subscriptions (
  id uuid PRIMARY KEY,
  subscriber_id text NOT NULL,
  plan text NOT NULL,
  "interval" text NOT NULL,
  quantity integer NOT NULL,
  status text NOT NULL,
  anchor date NOT NULL,
  period_start date NOT NULL,
  period_end date NOT NULL,
  trial_end date,
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  ended_on date,
  failed_attempts integer NOT NULL DEFAULT 0,
  retry_on date,
  pending_change jsonb,
  discount jsonb,
  card jsonb,
  version integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL
)`);
    await q.query(
      `CREATE INDEX subscriptions_subscriber_idx ON subscriptions (subscriber_id, created_at)`,
    );
    await q.query(
      `CREATE INDEX subscriptions_period_end_idx ON subscriptions (status, period_end)`,
    );
    await q.query(`CREATE INDEX subscriptions_retry_on_idx ON subscriptions (status, retry_on)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE subscriptions`);
  }
}
