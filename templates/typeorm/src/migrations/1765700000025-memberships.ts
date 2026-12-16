import type { MigrationInterface, QueryRunner } from 'typeorm';

/** One table: memberships. */
export class CreateMemberships1765700000025 implements MigrationInterface {
  name = 'CreateMemberships1765700000025';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL CONSTRAINT memberships_organization_fk REFERENCES organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  role_id uuid NOT NULL CONSTRAINT memberships_role_fk REFERENCES organization_roles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT memberships_member_key UNIQUE (organization_id, user_id)
)`);
    await q.query(`CREATE INDEX memberships_user_idx ON memberships (user_id)`);
    await q.query(`CREATE INDEX memberships_role_idx ON memberships (role_id)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE memberships`);
  }
}
