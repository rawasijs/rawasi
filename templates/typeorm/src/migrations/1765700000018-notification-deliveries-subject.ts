import type { MigrationInterface, QueryRunner } from 'typeorm';

/** One table: notification_deliveries keeps what each notification was about. */
export class NotificationDeliveriesSubject1765700000018 implements MigrationInterface {
  name = 'NotificationDeliveriesSubject1765700000018';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE notification_deliveries ADD COLUMN subject_type text`);
    await q.query(`ALTER TABLE notification_deliveries ADD COLUMN subject_id text`);
    await q.query(
      `CREATE INDEX notification_deliveries_subject_idx ON notification_deliveries (subject_type, subject_id)`,
    );
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP INDEX notification_deliveries_subject_idx`);
    await q.query(`ALTER TABLE notification_deliveries DROP COLUMN subject_id`);
    await q.query(`ALTER TABLE notification_deliveries DROP COLUMN subject_type`);
  }
}
