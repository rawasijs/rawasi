import type { MigrationInterface, QueryRunner } from 'typeorm';

/** One table: journal_entries. */
export class CreateJournalEntries1765700000014 implements MigrationInterface {
  name = 'CreateJournalEntries1765700000014';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE journal_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date date NOT NULL,
  memo text,
  reference text,
  reversal_of uuid,
  created_by text NOT NULL,
  posted_at timestamptz NOT NULL DEFAULT now()
)`);
    await q.query(
      `CREATE UNIQUE INDEX journal_entries_reversal_key ON journal_entries (reversal_of)`,
    );
    await q.query(`CREATE INDEX journal_entries_date_idx ON journal_entries (date)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE journal_entries`);
  }
}
