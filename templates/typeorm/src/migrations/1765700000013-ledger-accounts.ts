import type { MigrationInterface, QueryRunner } from 'typeorm';

/** One table: ledger_accounts. */
export class CreateLedgerAccounts1765700000013 implements MigrationInterface {
  name = 'CreateLedgerAccounts1765700000013';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE ledger_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL,
  name text NOT NULL,
  type text NOT NULL,
  parent_id uuid
)`);
    await q.query(`CREATE UNIQUE INDEX ledger_accounts_code_key ON ledger_accounts (code)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE ledger_accounts`);
  }
}
