import type { MigrationInterface, QueryRunner } from 'typeorm';

/** The gateway each payment was made at, to ask it when the project's gateway changed since. */
export class AddSubscriptionPaymentsProvider1765700000027 implements MigrationInterface {
  name = 'AddSubscriptionPaymentsProvider1765700000027';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE subscription_payments ADD COLUMN provider text`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE subscription_payments DROP COLUMN provider`);
  }
}
