import type { MigrationInterface, QueryRunner } from 'typeorm';

/** One table: approval_requests gains the current step's approvers, indexed for the inbox. */
export class ApprovalRequestsCurrentApprovers1765700000017 implements MigrationInterface {
  name = 'ApprovalRequestsCurrentApprovers1765700000017';

  async up(q: QueryRunner): Promise<void> {
    await q.query(
      `ALTER TABLE approval_requests ADD COLUMN current_approvers text[] NOT NULL DEFAULT '{}'`,
    );
    await q.query(
      `CREATE INDEX approval_requests_current_approvers_idx ON approval_requests USING gin (current_approvers)`,
    );
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP INDEX approval_requests_current_approvers_idx`);
    await q.query(`ALTER TABLE approval_requests DROP COLUMN current_approvers`);
  }
}
