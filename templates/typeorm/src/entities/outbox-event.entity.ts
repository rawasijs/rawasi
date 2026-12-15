import type { JsonValue } from './transformers';
import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

@Entity('outbox_events')
@Index('outbox_events_due_idx', ['status', 'nextAttemptAt'])
export class OutboxEventEntity {
  @PrimaryColumn('uuid') id: string;
  @Column({ type: 'text' }) name: string;
  @Column({ type: 'jsonb' }) payload: JsonValue;
  @Column({ type: 'text', name: 'aggregate_id', nullable: true }) aggregateId: string | null;
  @Column({ type: 'timestamptz', name: 'created_at' }) createdAt: Date;
  @Column({ type: 'integer', default: 0 }) attempts: number;
  @Column({ type: 'timestamptz', name: 'next_attempt_at', nullable: true })
  nextAttemptAt: Date | null;
  @Column({ type: 'text', default: 'pending' }) status: string;
  @Column({ type: 'text', name: 'last_error', nullable: true }) lastError: string | null;
  @Column({ type: 'timestamptz', name: 'locked_until', nullable: true }) lockedUntil: Date | null;
}
