import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { bigintToNumber } from './transformers';

@Entity('ledger_accounts')
@Index('ledger_accounts_code_key', ['code'], { unique: true })
export class LedgerAccountEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'text' }) code: string;
  @Column({ type: 'text' }) name: string;
  @Column({ type: 'text' }) type: string;
  @Column({ type: 'uuid', name: 'parent_id', nullable: true }) parentId: string | null;
}

@Entity('journal_entries')
@Index('journal_entries_date_idx', ['date'])
@Index('journal_entries_reversal_key', ['reversalOf'], { unique: true })
export class JournalEntryEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'date' }) date: string;
  @Column({ type: 'text', nullable: true }) memo: string | null;
  @Column({ type: 'text', nullable: true }) reference: string | null;
  @Column({ type: 'uuid', name: 'reversal_of', nullable: true }) reversalOf: string | null;
  @Column({ type: 'text', name: 'created_by' }) createdBy: string;
  @CreateDateColumn({ type: 'timestamptz', name: 'posted_at' }) postedAt: Date;
  @OneToMany(() => JournalLineEntity, (l) => l.entry, { cascade: ['insert'] })
  lines: JournalLineEntity[];
}

@Entity('journal_lines')
@Index('journal_lines_account_idx', ['accountId'])
export class JournalLineEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'uuid', name: 'entry_id' }) entryId: string;
  @ManyToOne(() => JournalEntryEntity, (e) => e.lines, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'entry_id', foreignKeyConstraintName: 'journal_lines_entry_fk' })
  entry: JournalEntryEntity;
  @Column({ type: 'uuid', name: 'account_id' }) accountId: string;
  @ManyToOne(() => LedgerAccountEntity)
  @JoinColumn({ name: 'account_id', foreignKeyConstraintName: 'journal_lines_account_fk' })
  account: LedgerAccountEntity;
  @Column({ type: 'bigint', default: 0, transformer: bigintToNumber }) debit: number;
  @Column({ type: 'bigint', default: 0, transformer: bigintToNumber }) credit: number;
  @Column({ type: 'text', nullable: true }) memo: string | null;
}
