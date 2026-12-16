export * from './transformers';
export * from './audit-log.entity';
export * from './notification.entity';
export * from './outbox-event.entity';
export * from './setting.entity';
export * from './webhook.entity';
export * from './auth.entity';
export * from './approval-request.entity';
export * from './whatsapp-message.entity';
export * from './sequence.entity';
export * from './ledger.entity';
export * from './zatca-unit.entity';
export * from './subscription.entity';
export * from './organization.entity';

import { ApprovalRequestEntity } from './approval-request.entity';
import { AuditLogEntity } from './audit-log.entity';
import { OtpChallengeEntity, RefreshTokenEntity } from './auth.entity';
import { JournalEntryEntity, JournalLineEntity, LedgerAccountEntity } from './ledger.entity';
import { NotificationDeliveryEntity, NotificationEntity } from './notification.entity';
import {
  MembershipEntity,
  OrganizationEntity,
  OrganizationRoleEntity,
} from './organization.entity';
import { OutboxEventEntity } from './outbox-event.entity';
import { SequenceEntity } from './sequence.entity';
import { SettingEntity } from './setting.entity';
import {
  SubscriptionEntity,
  SubscriptionInvoiceEntity,
  SubscriptionPaymentEntity,
} from './subscription.entity';
import { WebhookDeliveryEntity, WebhookEndpointEntity } from './webhook.entity';
import { WhatsAppMessageEntity } from './whatsapp-message.entity';
import { ZatcaUnitEntity } from './zatca-unit.entity';

/** Every template entity, for the DataSource `entities` list. */
export const TEMPLATE_ENTITIES = [
  AuditLogEntity,
  NotificationEntity,
  NotificationDeliveryEntity,
  OutboxEventEntity,
  SettingEntity,
  WebhookEndpointEntity,
  WebhookDeliveryEntity,
  RefreshTokenEntity,
  OtpChallengeEntity,
  ApprovalRequestEntity,
  WhatsAppMessageEntity,
  SequenceEntity,
  LedgerAccountEntity,
  JournalEntryEntity,
  JournalLineEntity,
  ZatcaUnitEntity,
  SubscriptionEntity,
  SubscriptionInvoiceEntity,
  SubscriptionPaymentEntity,
  OrganizationEntity,
  OrganizationRoleEntity,
  MembershipEntity,
];
