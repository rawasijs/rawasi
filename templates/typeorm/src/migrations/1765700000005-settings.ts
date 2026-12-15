import type { MigrationInterface, QueryRunner } from 'typeorm';

/** One table: settings. */
export class CreateSettings1765700000005 implements MigrationInterface {
  name = 'CreateSettings1765700000005';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE settings (
  key text NOT NULL,
  scope text NOT NULL DEFAULT '',
  value text NOT NULL,
  updated_by text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (key, scope)
)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE settings`);
  }
}
