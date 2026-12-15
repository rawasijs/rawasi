import type { MigrationInterface, QueryRunner } from 'typeorm';

/** One table: otp_challenges. */
export class CreateOtpChallenges1765700000009 implements MigrationInterface {
  name = 'CreateOtpChallenges1765700000009';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE otp_challenges (
  id uuid PRIMARY KEY,
  destination text NOT NULL,
  purpose text NOT NULL,
  code_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL
)`);
    await q.query(
      `CREATE INDEX otp_challenges_lookup_idx ON otp_challenges (destination, purpose, created_at)`,
    );
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE otp_challenges`);
  }
}
