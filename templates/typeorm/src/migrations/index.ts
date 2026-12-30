import { CreateAuditLogs1765700000001 } from './1765700000001-audit-logs';
import { CreateNotifications1765700000002 } from './1765700000002-notifications';
import { CreateNotificationDeliveries1765700000003 } from './1765700000003-notification-deliveries';
import { CreateOutboxEvents1765700000004 } from './1765700000004-outbox-events';
import { CreateSettings1765700000005 } from './1765700000005-settings';
import { CreateWebhookEndpoints1765700000006 } from './1765700000006-webhook-endpoints';
import { CreateWebhookDeliveries1765700000007 } from './1765700000007-webhook-deliveries';
import { CreateRefreshTokens1765700000008 } from './1765700000008-refresh-tokens';
import { CreateOtpChallenges1765700000009 } from './1765700000009-otp-challenges';
import { CreateApprovalRequests1765700000010 } from './1765700000010-approval-requests';
import { CreateWhatsAppMessages1765700000011 } from './1765700000011-whatsapp-messages';
import { CreateSequences1765700000012 } from './1765700000012-sequences';
import { CreateLedgerAccounts1765700000013 } from './1765700000013-ledger-accounts';
import { CreateJournalEntries1765700000014 } from './1765700000014-journal-entries';
import { CreateJournalLines1765700000015 } from './1765700000015-journal-lines';
import { WhatsAppMessagesContactName1765700000016 } from './1765700000016-whatsapp-messages-contact-name';
import { ApprovalRequestsCurrentApprovers1765700000017 } from './1765700000017-approval-requests-current-approvers';
import { NotificationDeliveriesSubject1765700000018 } from './1765700000018-notification-deliveries-subject';
import { CreateZatcaUnits1765700000019 } from './1765700000019-zatca-units';
import { CreateSubscriptions1765700000020 } from './1765700000020-subscriptions';
import { CreateSubscriptionInvoices1765700000021 } from './1765700000021-subscription-invoices';
import { CreateSubscriptionPayments1765700000022 } from './1765700000022-subscription-payments';
import { CreateOrganizations1765700000023 } from './1765700000023-organizations';
import { CreateOrganizationRoles1765700000024 } from './1765700000024-organization-roles';
import { CreateMemberships1765700000025 } from './1765700000025-memberships';
import { WhatsAppMessagesNumber1765700000026 } from './1765700000026-whatsapp-messages-number';
import { AddSubscriptionPaymentsProvider1765700000027 } from './1765700000027-subscription-payments-provider';

/** In order: parents before children. */
export const TEMPLATE_MIGRATIONS = [
  CreateAuditLogs1765700000001,
  CreateNotifications1765700000002,
  CreateNotificationDeliveries1765700000003,
  CreateOutboxEvents1765700000004,
  CreateSettings1765700000005,
  CreateWebhookEndpoints1765700000006,
  CreateWebhookDeliveries1765700000007,
  CreateRefreshTokens1765700000008,
  CreateOtpChallenges1765700000009,
  CreateApprovalRequests1765700000010,
  CreateWhatsAppMessages1765700000011,
  CreateSequences1765700000012,
  CreateLedgerAccounts1765700000013,
  CreateJournalEntries1765700000014,
  CreateJournalLines1765700000015,
  WhatsAppMessagesContactName1765700000016,
  ApprovalRequestsCurrentApprovers1765700000017,
  NotificationDeliveriesSubject1765700000018,
  CreateZatcaUnits1765700000019,
  CreateSubscriptions1765700000020,
  CreateSubscriptionInvoices1765700000021,
  CreateSubscriptionPayments1765700000022,
  CreateOrganizations1765700000023,
  CreateOrganizationRoles1765700000024,
  CreateMemberships1765700000025,
  WhatsAppMessagesNumber1765700000026,
  AddSubscriptionPaymentsProvider1765700000027,
];
