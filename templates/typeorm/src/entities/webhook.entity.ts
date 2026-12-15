import type { JsonValue } from './transformers';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('webhook_endpoints')
@Index('webhook_endpoints_scope_idx', ['scopeId'])
export class WebhookEndpointEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'text', name: 'scope_id', nullable: true }) scopeId: string | null;
  @Column({ type: 'text' }) url: string;
  @Column({ type: 'text', name: 'secret_sealed' }) secretSealed: string;
  @Column({ type: 'text', array: true }) events: string[];
  @Column({ type: 'boolean', default: false }) paused: boolean;
  @Column({ type: 'text', name: 'paused_reason', nullable: true }) pausedReason: string | null;
  @Column({ type: 'integer', name: 'consecutive_failures', default: 0 })
  consecutiveFailures: number;
  @Column({ type: 'text', name: 'created_by' }) createdBy: string;
  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' }) createdAt: Date;
}

@Entity('webhook_deliveries')
@Index('webhook_deliveries_due_idx', ['status', 'nextAttemptAt'])
@Index('webhook_deliveries_endpoint_idx', ['endpointId', 'createdAt'])
export class WebhookDeliveryEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'uuid', name: 'endpoint_id' }) endpointId: string;
  @ManyToOne(() => WebhookEndpointEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'endpoint_id', foreignKeyConstraintName: 'webhook_deliveries_endpoint_fk' })
  endpoint: WebhookEndpointEntity;
  @Column({ type: 'text' }) event: string;
  @Column({ type: 'jsonb' }) data: JsonValue;
  @Column({ type: 'text', name: 'scope_id', nullable: true }) scopeId: string | null;
  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' }) createdAt: Date;
  @Column({ type: 'integer', default: 0 }) attempts: number;
  @Column({ type: 'timestamptz', name: 'next_attempt_at', nullable: true })
  nextAttemptAt: Date | null;
  @Column({ type: 'text', default: 'retrying' }) status: string;
  @Column({ type: 'integer', name: 'last_status_code', nullable: true }) lastStatusCode:
    number | null;
  @Column({ type: 'text', name: 'last_error', nullable: true }) lastError: string | null;
  @Column({ type: 'integer', name: 'duration_ms', nullable: true }) durationMs: number | null;
}
