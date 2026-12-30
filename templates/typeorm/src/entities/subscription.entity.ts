import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { bigintToNumber, type JsonValue } from './transformers';

/**
 * @rawasi/nest-subscriptions: the state @rawasi/subscriptions works on, civil dates as DATE (TypeORM
 * reads them as `YYYY-MM-DD`); version for safe concurrent saves.
 */
@Entity('subscriptions')
@Index('subscriptions_subscriber_idx', ['subscriberId', 'createdAt'])
@Index('subscriptions_period_end_idx', ['status', 'periodEnd'])
@Index('subscriptions_retry_on_idx', ['status', 'retryOn'])
export class SubscriptionEntity {
  @PrimaryColumn('uuid') id: string;
  @Column({ type: 'text', name: 'subscriber_id' }) subscriberId: string;
  @Column({ type: 'text' }) plan: string;
  @Column({ type: 'text' }) interval: string;
  @Column({ type: 'integer' }) quantity: number;
  @Column({ type: 'text' }) status: string;
  @Column({ type: 'date' }) anchor: string;
  @Column({ type: 'date', name: 'period_start' }) periodStart: string;
  @Column({ type: 'date', name: 'period_end' }) periodEnd: string;
  @Column({ type: 'date', name: 'trial_end', nullable: true }) trialEnd: string | null;
  @Column({ type: 'boolean', name: 'cancel_at_period_end', default: false })
  cancelAtPeriodEnd: boolean;
  @Column({ type: 'date', name: 'ended_on', nullable: true }) endedOn: string | null;
  @Column({ type: 'integer', name: 'failed_attempts', default: 0 }) failedAttempts: number;
  @Column({ type: 'date', name: 'retry_on', nullable: true }) retryOn: string | null;
  @Column({ type: 'jsonb', name: 'pending_change', nullable: true })
  pendingChange: JsonValue | null;
  @Column({ type: 'jsonb', nullable: true }) discount: JsonValue | null;
  /** The kept card (gateway reference, brand, last four): never a card number. */
  @Column({ type: 'jsonb', nullable: true }) card: JsonValue | null;
  @Column({ type: 'integer', default: 0 }) version: number;
  @Column({ type: 'timestamptz', name: 'created_at' }) createdAt: Date;
}

/** Invoices of a subscription: lines as JSON, VAT included, money in halalas. */
@Entity('subscription_invoices')
@Index('subscription_invoices_open_idx', ['subscriptionId', 'status', 'createdAt'])
@Index('subscription_invoices_subscriber_idx', ['subscriberId', 'createdAt'])
export class SubscriptionInvoiceEntity {
  @PrimaryColumn('uuid') id: string;
  @Column({ type: 'uuid', name: 'subscription_id' }) subscriptionId: string;
  @ManyToOne(() => SubscriptionEntity, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'subscription_id',
    foreignKeyConstraintName: 'subscription_invoices_subscription_fk',
  })
  subscription: SubscriptionEntity;
  @Column({ type: 'text', name: 'subscriber_id' }) subscriberId: string;
  @Column({ type: 'text' }) reason: string;
  @Column({ type: 'jsonb' }) lines: JsonValue;
  @Column({ type: 'bigint', transformer: bigintToNumber }) total: number;
  @Column({ type: 'bigint', transformer: bigintToNumber }) vat: number;
  @Column({ type: 'text' }) status: string;
  @Column({ type: 'text', name: 'payment_id', nullable: true }) paymentId: string | null;
  @Column({ type: 'jsonb', name: 'payment_reference', nullable: true })
  paymentReference: JsonValue | null;
  @Column({ type: 'integer', default: 0 }) attempts: number;
  @Column({ type: 'text', nullable: true }) attention: string | null;
  @Column({ type: 'timestamptz', name: 'created_at' }) createdAt: Date;
  @Column({ type: 'timestamptz', name: 'paid_at', nullable: true }) paidAt: Date | null;
}

/** Every payment made at the gateway for an invoice, by the gateway's id; its outcome set once. */
@Entity('subscription_payments')
@Index('subscription_payments_invoice_idx', ['invoiceId'])
export class SubscriptionPaymentEntity {
  @PrimaryColumn({ type: 'text' }) id: string;
  @Column({ type: 'uuid', name: 'invoice_id' }) invoiceId: string;
  @ManyToOne(() => SubscriptionInvoiceEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'invoice_id', foreignKeyConstraintName: 'subscription_payments_invoice_fk' })
  invoice: SubscriptionInvoiceEntity;
  /** The gateway it was made at. */
  @Column({ type: 'text', nullable: true }) provider: string | null;
  @Column({ type: 'text' }) kind: string;
  @Column({ type: 'text' }) outcome: string;
  @Column({ type: 'jsonb', nullable: true }) reference: JsonValue | null;
  @Column({ type: 'timestamptz', name: 'created_at' }) createdAt: Date;
}
