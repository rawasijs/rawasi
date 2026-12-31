// rawasi:feature organizations
import { useHomeStore } from './slices/home.slice';
import { useMembersStore } from './slices/members.slice';
// rawasi:end organizations
// rawasi:feature accounts
import { useSessionsStore } from './slices/sessions.slice';
// rawasi:end accounts
// rawasi:feature invoicing
import { useTaxInvoicesStore } from './slices/tax-invoices.slice';
// rawasi:end invoicing
// rawasi:feature notifications
import { useNotificationsStore } from './slices/notifications.slice';
// rawasi:end notifications
// rawasi:feature organizations
import { forgetLists } from './paged';
// rawasi:end organizations
// rawasi:feature approvals
import { useApprovalsStore } from './slices/approvals.slice';
// rawasi:end approvals
// rawasi:feature payment-links
import { usePaymentLinksStore } from './slices/payment-links.slice';
// rawasi:end payment-links
// rawasi:feature cms
import { useSiteMessagesStore } from './slices/site-messages.slice';
// rawasi:end cms
// rawasi:feature whatsapp
import { useConversationsStore } from './slices/whatsapp.slice';
// rawasi:end whatsapp
// rawasi:feature organizations

/**
 * After a change, the screens that show it reload when next seen (like the web's query
 * invalidation): a member changed or let go touches the people list and the home figures.
 */
export function membersChanged() {
  useMembersStore.getState().markStale();
  useHomeStore.getState().markStale();
}

/**
 * The person acts in another organization: what was read in the last one is forgotten, and the
 * screens read the new one's (every list from its first page, the home figures when next seen).
 */
export function organizationChanged() {
  forgetLists();
  useHomeStore.getState().markStale();
}
// rawasi:end organizations

// rawasi:feature invoicing

/** An invoice was issued or corrected: the list reloads when next seen. */
export function taxInvoicesChanged() {
  useTaxInvoicesStore.getState().markStale();
}
// rawasi:end invoicing
// rawasi:feature notifications

/** My notifications were read: the list reloads when next seen. */
export function notificationsChanged() {
  useNotificationsStore.getState().markStale();
}
// rawasi:end notifications
// rawasi:feature accounts

/** My devices changed (a new password signs the others out): their list reloads when next seen. */
export function sessionsChanged() {
  useSessionsStore.getState().markStale();
}
// rawasi:end accounts
// rawasi:feature approvals

/** A request was asked for, decided on or withdrawn: the list reloads when next seen. */
export function approvalsChanged() {
  useApprovalsStore.getState().markStale();
}
// rawasi:end approvals
// rawasi:feature payment-links

/** A payment link was made, paid or cancelled: the list reloads when next seen. */
export function paymentLinksChanged() {
  usePaymentLinksStore.getState().markStale();
}
// rawasi:end payment-links
// rawasi:feature cms

/** A message from the site was read or deleted: the list reloads when next seen. */
export function siteMessagesChanged() {
  useSiteMessagesStore.getState().markStale();
}
// rawasi:end cms
// rawasi:feature whatsapp

/** A customer was answered: the conversations reload when next seen. */
export function conversationsChanged() {
  useConversationsStore.getState().markStale();
}
// rawasi:end whatsapp
