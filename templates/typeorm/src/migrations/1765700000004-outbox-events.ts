import type { MigrationInterface, QueryRunner } from 'typeorm';

/** One table: outbox_events. */
export class CreateOutboxEvents1765700000004 implements MigrationInterface {
  name = 'CreateOutboxEvents1765700000004';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE outbox_events (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  payload jsonb NOT NULL,
  aggregate_id text,
  created_at timestamptz NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz,
  status text NOT NULL DEFAULT 'pending',
  last_error text,
  locked_until timestamptz
)`);
    await q.query(`CREATE INDEX outbox_events_due_idx ON outbox_events (status, next_attempt_at)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE outbox_events`);
  }
}
