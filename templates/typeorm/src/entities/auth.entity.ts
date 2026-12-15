import { Column, CreateDateColumn, Entity, Index, PrimaryColumn } from 'typeorm';

@Entity('refresh_tokens')
@Index('refresh_tokens_family_idx', ['familyId'])
@Index('refresh_tokens_user_idx', ['userId'])
@Index('refresh_tokens_hash_key', ['tokenHash'], { unique: true })
export class RefreshTokenEntity {
  @PrimaryColumn('uuid') id: string;
  @Column({ type: 'text', name: 'user_id' }) userId: string;
  @Column({ type: 'uuid', name: 'family_id' }) familyId: string;
  @Column({ type: 'text', name: 'token_hash' }) tokenHash: string;
  @Column({ type: 'timestamptz', name: 'expires_at' }) expiresAt: Date;
  @Column({ type: 'timestamptz', name: 'used_at', nullable: true }) usedAt: Date | null;
  @Column({ type: 'timestamptz', name: 'revoked_at', nullable: true }) revokedAt: Date | null;
  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' }) createdAt: Date;
}

@Entity('otp_challenges')
@Index('otp_challenges_lookup_idx', ['destination', 'purpose', 'createdAt'])
export class OtpChallengeEntity {
  @PrimaryColumn('uuid') id: string;
  @Column({ type: 'text' }) destination: string;
  @Column({ type: 'text' }) purpose: string;
  @Column({ type: 'text', name: 'code_hash' }) codeHash: string;
  @Column({ type: 'timestamptz', name: 'expires_at' }) expiresAt: Date;
  @Column({ type: 'integer', default: 0 }) attempts: number;
  @Column({ type: 'timestamptz', name: 'consumed_at', nullable: true }) consumedAt: Date | null;
  @Column({ type: 'timestamptz', name: 'created_at' }) createdAt: Date;
}
