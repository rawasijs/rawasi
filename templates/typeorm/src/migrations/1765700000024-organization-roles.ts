import type { MigrationInterface, QueryRunner } from 'typeorm';

/** One table: organization_roles. */
export class CreateOrganizationRoles1765700000024 implements MigrationInterface {
  name = 'CreateOrganizationRoles1765700000024';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE organization_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL CONSTRAINT organization_roles_organization_fk REFERENCES organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  permissions text[] NOT NULL DEFAULT '{}',
  is_owner boolean NOT NULL DEFAULT false,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT organization_roles_name_key UNIQUE (organization_id, name)
)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE organization_roles`);
  }
}
