import type { JsonValue } from './transformers';
import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity('notifications')
@Index('notifications_user_idx', ['userId', 'readAt', 'createdAt'])
export class NotificationEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'text', name: 'user_id' }) userId: string;
  @Column({ type: 'text', name: 'template_key' }) templateKey: string;
  @Column({ type: 'text' }) title: string;
  @Column({ type: 'text' }) body: string;
  @Column({ type: 'text', nullable: true }) link: string | null;
  @Column({ type: 'jsonb', nullable: true }) data: JsonValue | null;
  @Column({ type: 'timestamptz', name: 'read_at', nullable: true }) readAt: Date | null;
  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' }) createdAt: Date;
}

@Entity('notification_deliveries')
@Index('notification_deliveries_at_idx', ['at'])
@Index('notification_deliveries_subject_idx', ['subjectType', 'subjectId'])
export class NotificationDeliveryEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'text' }) channel: string;
  @Column({ type: 'text', name: 'template_key' }) templateKey: string;
  @Column({ type: 'text' }) recipient: string;
  @Column({ type: 'text' }) provider: string;
  @Column({ type: 'text' }) status: string;
  @Column({ type: 'text', nullable: true }) reason: string | null;
  @Column({ type: 'boolean', nullable: true }) retriable: boolean | null;
  @Column({ type: 'text', name: 'provider_message_id', nullable: true }) providerMessageId:
    string | null;
  @Column({ type: 'timestamptz' }) at: Date;
  /** What it was about (NotifyInput.subject): `booking` and its id. */
  @Column({ type: 'text', name: 'subject_type', nullable: true }) subjectType: string | null;
  @Column({ type: 'text', name: 'subject_id', nullable: true }) subjectId: string | null;
}
