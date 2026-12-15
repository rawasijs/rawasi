import type { MigrationInterface, QueryRunner } from 'typeorm';

/** One table: notifications. */
export class CreateNotifications1765700000002 implements MigrationInterface {
  name = 'CreateNotifications1765700000002';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL,
  template_key text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  link text,
  data jsonb,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
)`);
    await q.query(
      `CREATE INDEX notifications_user_idx ON notifications (user_id, read_at, created_at)`,
    );
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE notifications`);
  }
}
