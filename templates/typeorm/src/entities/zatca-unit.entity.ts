import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import type { JsonValue } from './transformers';

/** @rawasi/zatca: one row per solution unit (EGS); its key and secrets are sealed inside `record`. */
@Entity('zatca_units')
export class ZatcaUnitEntity {
  @PrimaryColumn({ type: 'text' }) id: string;
  @Column({ type: 'jsonb' }) record: JsonValue;
  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' }) updatedAt: Date;
}
