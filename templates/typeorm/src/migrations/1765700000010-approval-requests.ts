import type { MigrationInterface, QueryRunner } from 'typeorm';

/** One table: approval_requests. */
export class CreateApprovalRequests1765700000010 implements MigrationInterface {
  name = 'CreateApprovalRequests1765700000010';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE approval_requests (
  id uuid PRIMARY KEY,
  subject_type text NOT NULL,
  subject_id text NOT NULL,
  requester_id text NOT NULL,
  steps jsonb NOT NULL,
  current_step integer NOT NULL,
  status text NOT NULL,
  decisions jsonb NOT NULL DEFAULT '[]',
  version integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL,
  closed_at timestamptz
)`);
    await q.query(`CREATE INDEX approval_requests_status_idx ON approval_requests (status)`);
    await q.query(
      `CREATE INDEX approval_requests_subject_idx ON approval_requests (subject_type, subject_id)`,
    );
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE approval_requests`);
  }
}
