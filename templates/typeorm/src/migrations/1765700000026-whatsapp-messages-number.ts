import type { MigrationInterface, QueryRunner } from 'typeorm';

/** One table: whatsapp_messages read per business number (each its own inbox and 24 hours). */
export class WhatsAppMessagesNumber1765700000026 implements MigrationInterface {
  name = 'WhatsAppMessagesNumber1765700000026';

  async up(q: QueryRunner): Promise<void> {
    await q.query(
      `CREATE INDEX whatsapp_messages_number_idx ON whatsapp_messages (phone_number_id, contact, at)`,
    );
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP INDEX whatsapp_messages_number_idx`);
  }
}
