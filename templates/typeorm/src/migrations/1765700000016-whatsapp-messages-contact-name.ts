import type { MigrationInterface, QueryRunner } from 'typeorm';

/** One table: whatsapp_messages gains the sender's profile name (for the inbox). */
export class WhatsAppMessagesContactName1765700000016 implements MigrationInterface {
  name = 'WhatsAppMessagesContactName1765700000016';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE whatsapp_messages ADD COLUMN contact_name text`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE whatsapp_messages DROP COLUMN contact_name`);
  }
}
