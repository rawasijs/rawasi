import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

/** scope '' = the whole platform. */
@Entity('settings')
export class SettingEntity {
  @PrimaryColumn({ type: 'text' }) key: string;
  @PrimaryColumn({ type: 'text', default: '' }) scope: string;
  @Column({ type: 'text' }) value: string;
  @Column({ type: 'text', name: 'updated_by', nullable: true }) updatedBy: string | null;
  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' }) updatedAt: Date;
}
