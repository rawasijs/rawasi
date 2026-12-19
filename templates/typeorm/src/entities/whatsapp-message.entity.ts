import type { JsonValue } from './transformers';
import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity('whatsapp_messages')
@Index('whatsapp_messages_contact_idx', ['contact', 'at'])
@Index('whatsapp_messages_number_idx', ['phoneNumberId', 'contact', 'at'])
@Index('whatsapp_messages_wa_id_key', ['waMessageId'], { unique: true })
export class WhatsAppMessageEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'text', name: 'phone_number_id' }) phoneNumberId: string;
  @Column({ type: 'text', name: 'wa_message_id' }) waMessageId: string;
  @Column({ type: 'text' }) direction: string;
  @Column({ type: 'text' }) contact: string;
  @Column({ type: 'text', name: 'contact_name', nullable: true }) contactName: string | null;
  @Column({ type: 'text' }) type: string;
  @Column({ type: 'text', nullable: true }) text: string | null;
  @Column({ type: 'jsonb', nullable: true }) media: JsonValue | null;
  @Column({ type: 'text', nullable: true }) status: string | null;
  @Column({ type: 'jsonb', nullable: true }) error: JsonValue | null;
  @Column({ type: 'timestamptz' }) at: Date;
}
