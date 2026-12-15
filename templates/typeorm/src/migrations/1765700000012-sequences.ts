import type { MigrationInterface, QueryRunner } from 'typeorm';

/** One table: sequences. */
export class CreateSequences1765700000012 implements MigrationInterface {
  name = 'CreateSequences1765700000012';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE sequences (
  name text NOT NULL,
  period text NOT NULL DEFAULT '',
  value bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (name, period)
)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE sequences`);
  }
}
