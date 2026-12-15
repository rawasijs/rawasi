import type { JsonValue } from './transformers';
import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

@Entity('audit_logs')
@Index('audit_logs_entity_idx', ['entityType', 'entityId', 'at'])
@Index('audit_logs_scope_idx', ['scopeId', 'at'])
export class AuditLogEntity {
  @PrimaryColumn('uuid') id: string;
  @Column({ type: 'text', name: 'entity_type' }) entityType: string;
  @Column({ type: 'text', name: 'entity_id' }) entityId: string;
  @Column({ type: 'text' }) action: string;
  @Column({ type: 'text', nullable: true }) description: string | null;
  @Column({ type: 'jsonb', default: () => "'[]'" }) changes: JsonValue;
  @Column({ type: 'jsonb', nullable: true }) snapshot: JsonValue | null;
  @Column({ type: 'text', name: 'actor_type' }) actorType: string;
  @Column({ type: 'text', name: 'actor_id' }) actorId: string;
  @Column({ type: 'text', name: 'on_behalf_of', nullable: true }) onBehalfOf: string | null;
  @Column({ type: 'text', name: 'scope_id', nullable: true }) scopeId: string | null;
  @Column({ type: 'text', name: 'request_id', nullable: true }) requestId: string | null;
  @Column({ type: 'text', nullable: true }) ip: string | null;
  @Column({ type: 'jsonb', nullable: true }) metadata: JsonValue | null;
  @Column({ type: 'timestamptz' }) at: Date;
}
