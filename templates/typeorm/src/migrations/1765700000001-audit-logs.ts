import type { MigrationInterface, QueryRunner } from 'typeorm';

/** One table: audit_logs. */
export class CreateAuditLogs1765700000001 implements MigrationInterface {
  name = 'CreateAuditLogs1765700000001';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE audit_logs (
  id uuid PRIMARY KEY,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  action text NOT NULL,
  description text,
  changes jsonb NOT NULL DEFAULT '[]',
  snapshot jsonb,
  actor_type text NOT NULL,
  actor_id text NOT NULL,
  on_behalf_of text,
  scope_id text,
  request_id text,
  ip text,
  metadata jsonb,
  at timestamptz NOT NULL
)`);
    await q.query(`CREATE INDEX audit_logs_entity_idx ON audit_logs (entity_type, entity_id, at)`);
    await q.query(`CREATE INDEX audit_logs_scope_idx ON audit_logs (scope_id, at)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE audit_logs`);
  }
}
