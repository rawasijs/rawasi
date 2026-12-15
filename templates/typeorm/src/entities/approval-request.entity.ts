import type { JsonValue } from './transformers';
import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

@Entity('approval_requests')
@Index('approval_requests_status_idx', ['status'])
@Index('approval_requests_subject_idx', ['subjectType', 'subjectId'])
@Index('approval_requests_current_approvers_idx', { synchronize: false })
export class ApprovalRequestEntity {
  @PrimaryColumn('uuid') id: string;
  @Column({ type: 'text', name: 'subject_type' }) subjectType: string;
  @Column({ type: 'text', name: 'subject_id' }) subjectId: string;
  @Column({ type: 'text', name: 'requester_id' }) requesterId: string;
  @Column({ type: 'jsonb' }) steps: JsonValue;
  @Column({ type: 'integer', name: 'current_step' }) currentStep: number;
  @Column({ type: 'text' }) status: string;
  @Column({ type: 'jsonb', default: () => "'[]'" }) decisions: JsonValue;
  @Column({ type: 'integer', default: 0 }) version: number;
  @Column({ type: 'timestamptz', name: 'created_at' }) createdAt: Date;
  @Column({ type: 'timestamptz', name: 'closed_at', nullable: true }) closedAt: Date | null;
  /** The current step's approvers (`user:<id>`, `role:<id>`, `perm:<key>`); empty once decided. GIN-indexed by migration 017. */
  @Column({ type: 'text', array: true, name: 'current_approvers', default: () => "'{}'" })
  currentApprovers: string[];
}
