import type { MigrationInterface, QueryRunner } from 'typeorm';

/** One table: journal_lines. */
export class CreateJournalLines1765700000015 implements MigrationInterface {
  name = 'CreateJournalLines1765700000015';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE journal_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id uuid NOT NULL CONSTRAINT journal_lines_entry_fk REFERENCES journal_entries(id) ON DELETE CASCADE,
  account_id uuid NOT NULL CONSTRAINT journal_lines_account_fk REFERENCES ledger_accounts(id),
  debit bigint NOT NULL DEFAULT 0,
  credit bigint NOT NULL DEFAULT 0,
  memo text
)`);
    await q.query(`CREATE INDEX journal_lines_account_idx ON journal_lines (account_id)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE journal_lines`);
  }
}
