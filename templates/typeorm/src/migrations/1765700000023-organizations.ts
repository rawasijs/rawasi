import type { MigrationInterface, QueryRunner } from 'typeorm';

/** One table: organizations. */
export class CreateOrganizations1765700000023 implements MigrationInterface {
  name = 'CreateOrganizations1765700000023';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE organizations`);
  }
}
