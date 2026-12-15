import type { MigrationInterface, QueryRunner } from 'typeorm';

/** One table: zatca_units. */
export class CreateZatcaUnits1765700000019 implements MigrationInterface {
  name = 'CreateZatcaUnits1765700000019';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE zatca_units (
  id text PRIMARY KEY,
  record jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE zatca_units`);
  }
}
