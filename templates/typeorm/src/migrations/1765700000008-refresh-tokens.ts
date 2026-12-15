import type { MigrationInterface, QueryRunner } from 'typeorm';

/** One table: refresh_tokens. */
export class CreateRefreshTokens1765700000008 implements MigrationInterface {
  name = 'CreateRefreshTokens1765700000008';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE refresh_tokens (
  id uuid PRIMARY KEY,
  user_id text NOT NULL,
  family_id uuid NOT NULL,
  token_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
)`);
    await q.query(`CREATE UNIQUE INDEX refresh_tokens_hash_key ON refresh_tokens (token_hash)`);
    await q.query(`CREATE INDEX refresh_tokens_family_idx ON refresh_tokens (family_id)`);
    await q.query(`CREATE INDEX refresh_tokens_user_idx ON refresh_tokens (user_id)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE refresh_tokens`);
  }
}
