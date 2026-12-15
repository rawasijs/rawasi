import type { MigrationInterface, QueryRunner } from 'typeorm';

/** One table: whatsapp_messages. */
export class CreateWhatsAppMessages1765700000011 implements MigrationInterface {
  name = 'CreateWhatsAppMessages1765700000011';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE whatsapp_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_number_id text NOT NULL,
  wa_message_id text NOT NULL,
  direction text NOT NULL,
  contact text NOT NULL,
  type text NOT NULL,
  text text,
  media jsonb,
  status text,
  error jsonb,
  at timestamptz NOT NULL
)`);
    await q.query(
      `CREATE UNIQUE INDEX whatsapp_messages_wa_id_key ON whatsapp_messages (wa_message_id)`,
    );
    await q.query(`CREATE INDEX whatsapp_messages_contact_idx ON whatsapp_messages (contact, at)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE whatsapp_messages`);
  }
}
