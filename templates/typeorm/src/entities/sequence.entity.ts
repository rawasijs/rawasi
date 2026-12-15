import { Column, Entity, PrimaryColumn } from 'typeorm';
import { bigintToNumber } from './transformers';

@Entity('sequences')
export class SequenceEntity {
  @PrimaryColumn({ type: 'text' }) name: string;
  @PrimaryColumn({ type: 'text', default: '' }) period: string;
  @Column({ type: 'bigint', default: 0, transformer: bigintToNumber }) value: number;
}
