import { BASE_ERROR_CODES } from '@rawasi/shared';
import { appErrorFor } from '@rawasi/nest-common';
// rawasi:feature organizations
import { ORGANIZATION_ERROR_CODES } from '@rawasi/nest-organizations';
// rawasi:end organizations
// rawasi:feature billing
import { SUBSCRIPTIONS_ERROR_CODES } from '@rawasi/nest-subscriptions';
import { PAYMENT_ERROR_CODES } from '@rawasi/payments';
import { SUBSCRIPTION_ERROR_CODES } from '@rawasi/subscriptions';
// rawasi:end billing
// rawasi:feature invoicing
import { ZATCA_ERROR_CODES } from '@rawasi/zatca';
// rawasi:end invoicing
// rawasi:feature spreadsheets
import { SHEET_FILE_ERROR_CODES } from '@rawasi/spreadsheets';
// rawasi:end spreadsheets
// rawasi:feature whatsapp
import { WHATSAPP_ERROR_CODES } from '@rawasi/nest-whatsapp';
// rawasi:end whatsapp

/** The app's error codes: added, never renamed. Clients branch on these, never on messages. */
export const ERROR_CODES = {
  ...BASE_ERROR_CODES,
  // rawasi:feature accounts
  USER_EMAIL_TAKEN: 'USER_EMAIL_TAKEN',
  USER_MOBILE_TAKEN: 'USER_MOBILE_TAKEN',
  USER_SELF_CHANGE: 'USER_SELF_CHANGE',
  /** Changing someone who may do more than the one changing them. */
  USER_ABOVE_YOU: 'USER_ABOVE_YOU',
  /** Nobody who may do everything would be left. */
  LAST_ADMIN: 'LAST_ADMIN',
  /** Bringing back a record whose name or address another has now. */
  TRASH_TAKEN: 'TRASH_TAKEN',
  /** Bringing back a record before the one it belongs to (`meta.model`). */
  TRASH_PARENT_GONE: 'TRASH_PARENT_GONE',
  /** Giving or taking a permission one does not hold (`meta.keys`). */
  PERMISSION_NOT_YOURS: 'PERMISSION_NOT_YOURS',
  /** Changing my password: the current one I typed is wrong. */
  CURRENT_PASSWORD_WRONG: 'CURRENT_PASSWORD_WRONG',
  MFA_ALREADY_ENABLED: 'MFA_ALREADY_ENABLED',
  MFA_NOT_ENABLED: 'MFA_NOT_ENABLED',
  /** Turning two-step sign-in on before its setup (the secret) was started. */
  MFA_SETUP_REQUIRED: 'MFA_SETUP_REQUIRED',
  /** What the device signed is not right, is out of time, or is of a passkey removed since. */
  PASSKEY_REFUSED: 'PASSKEY_REFUSED',
  /** More than a person may keep. */
  PASSKEY_LIMIT: 'PASSKEY_LIMIT',
  ROLE_NAME_TAKEN: 'ROLE_NAME_TAKEN',
  ROLE_IN_USE: 'ROLE_IN_USE',
  UNKNOWN_PERMISSION: 'UNKNOWN_PERMISSION',
  /** Signing up is closed (`SIGN_UP=closed`): people are added, they do not sign up. */
  SIGN_UP_CLOSED: 'SIGN_UP_CLOSED',
  // rawasi:end accounts
  // rawasi:feature payment-links
  /** It was paid, or cancelled. */
  PAYMENT_LINK_NOT_PENDING: 'PAYMENT_LINK_NOT_PENDING',
  PAYMENT_LINK_EXPIRED: 'PAYMENT_LINK_EXPIRED',
  /** The record was paid for already. */
  PAYMENT_LINK_PAID: 'PAYMENT_LINK_PAID',
  /** The record has nothing to pay. */
  PAYMENT_LINK_NOTHING: 'PAYMENT_LINK_NOTHING',
  /** No gateway is set: nobody can pay online. */
  PAYMENT_GATEWAY_OFF: 'PAYMENT_GATEWAY_OFF',
  PAYMENT_GATEWAY_FAILED: 'PAYMENT_GATEWAY_FAILED',
  /** Tabby or Tamara will not split it for this payer: the other ways are open. */
  PAYMENT_WAY_DECLINED: 'PAYMENT_WAY_DECLINED',
  PAYMENT_NOT_REFUNDABLE: 'PAYMENT_NOT_REFUNDABLE',
  /** What became of the refund is known already. */
  PAYMENT_REFUND_SETTLED: 'PAYMENT_REFUND_SETTLED',
  // rawasi:end payment-links
  // rawasi:feature webhooks
  /** Not https, or an address that is not there or is inside the server's own network (`meta.reason`). */
  WEBHOOK_URL_REFUSED: 'WEBHOOK_URL_REFUSED',
  // rawasi:end webhooks
  // rawasi:feature approvals
  /** Fewer people than a step asks for may agree to it (`meta.step`). */
  APPROVAL_STEP_EMPTY: 'APPROVAL_STEP_EMPTY',
  APPROVAL_NOT_PENDING: 'APPROVAL_NOT_PENDING',
  APPROVAL_NOT_ALLOWED: 'APPROVAL_NOT_ALLOWED',
  APPROVAL_SELF: 'APPROVAL_SELF',
  APPROVAL_ALREADY_DECIDED: 'APPROVAL_ALREADY_DECIDED',
  // rawasi:end approvals
  // rawasi:feature organizations
  /** An invitation link that is wrong, used or expired. */
  INVITATION_INVALID: 'INVITATION_INVALID',
  // Organizations: who acts where, and the owners' rules (@rawasi/nest-organizations).
  ...ORGANIZATION_ERROR_CODES,
  TEAM_NAME_TAKEN: 'TEAM_NAME_TAKEN',
  // rawasi:end organizations
  // rawasi:feature billing
  // Subscriptions: the module's codes, the plans' rules, and what the payment gateway refused.
  ...SUBSCRIPTIONS_ERROR_CODES,
  ...SUBSCRIPTION_ERROR_CODES,
  PAYMENT_DETAILS_MISSING: PAYMENT_ERROR_CODES.PAYMENT_DETAILS_MISSING,
  PAYMENT_DECLINED: PAYMENT_ERROR_CODES.PAYMENT_DECLINED,
  // rawasi:end billing
  // rawasi:feature cms
  /** A slug that is not one (`isSlug`, @rawasi/cms), or an address the site keeps (`meta.reason`). */
  CMS_SLUG_INVALID: 'CMS_SLUG_INVALID',
  /** Another page (or post) in this language has this slug. */
  CMS_SLUG_TAKEN: 'CMS_SLUG_TAKEN',
  /** A block of the body is wrong: `field` says which (`blocks.3.text`), `meta.reason` why. */
  CMS_BLOCK_INVALID: 'CMS_BLOCK_INVALID',
  /** A menu link is wrong: `field` says which (`items.2.href`), `meta.reason` why. */
  CMS_MENU_INVALID: 'CMS_MENU_INVALID',
  /** Someone saved this page or post after it was opened: open it again (`meta.version`). */
  CMS_EDIT_CONFLICT: 'CMS_EDIT_CONFLICT',
  /** The entry to translate is in the same language, is a translation, or has one already. */
  CMS_TRANSLATION_INVALID: 'CMS_TRANSLATION_INVALID',
  /** A category that still holds posts (`meta.postsCount`). */
  CMS_CATEGORY_IN_USE: 'CMS_CATEGORY_IN_USE',
  /** An SVG no browser reads as a drawing (`meta.reason`), or with entities of its own. */
  SVG_UNREADABLE: 'SVG_UNREADABLE',
  /** A file the site still shows (`meta.pages`, `meta.posts`, `meta.logo`). */
  CMS_MEDIA_IN_USE: 'CMS_MEDIA_IN_USE',
  /** The address moved: send the visitor on to `meta.slug` (301). */
  CMS_MOVED: 'CMS_MOVED',
  /** A preview link that is wrong or expired. */
  CMS_PREVIEW_INVALID: 'CMS_PREVIEW_INVALID',
  /** A redirect from an address that has one already. */
  CMS_REDIRECT_TAKEN: 'CMS_REDIRECT_TAKEN',
  /** The home page is an Arabic page: the English home shows its translation. */
  CMS_HOME_NOT_ARABIC: 'CMS_HOME_NOT_ARABIC',
  /** A form's question is wrong: `field` says which (`fields.2.options`), `meta.reason` why. */
  CMS_FORM_INVALID: 'CMS_FORM_INVALID',
  /** A visitor's answer to correct: `field` is `answers.<question>`, `meta.reason` why. */
  CMS_ANSWER_INVALID: 'CMS_ANSWER_INVALID',
  /** Something the site still shows (`meta.uses`: the first of what does). */
  CMS_IN_USE: 'CMS_IN_USE',
  /** A contact message with neither an email nor a mobile to answer it on. */
  CMS_MESSAGE_CONTACT_REQUIRED: 'CMS_MESSAGE_CONTACT_REQUIRED',
  // rawasi:end cms
  // rawasi:feature marketing
  /** An ad platform turned on or tried without its code, its secret or its address. */
  MARKETING_CONNECTION_INCOMPLETE: 'MARKETING_CONNECTION_INCOMPLETE',
  /** A platform tried without its test code: the try would be counted as a real one. */
  MARKETING_TEST_CODE_NEEDED: 'MARKETING_TEST_CODE_NEEDED',
  // rawasi:end marketing
  // rawasi:feature attachments
  /** A record already keeps the most files it may (MAX_ATTACHMENTS). */
  ATTACHMENTS_TOO_MANY: 'ATTACHMENTS_TOO_MANY',
  // rawasi:end attachments
  // rawasi:feature spreadsheets
  // A file that cannot be imported at all, as @rawasi/spreadsheets names it (a row's problems are
  // the import's, with their lines).
  ...SHEET_FILE_ERROR_CODES,
  /** Required fields no column of the file is matched to (`meta.fields`). */
  SHEET_COLUMNS_MISSING: 'SHEET_COLUMNS_MISSING',
  /** What the rows point at changed after they were checked, or one is there already: check again. */
  SHEET_IMPORT_CONFLICT: 'SHEET_IMPORT_CONFLICT',
  /** The import stopped on our side: nothing of it was saved; check it again. */
  SHEET_IMPORT_FAILED: 'SHEET_IMPORT_FAILED',
  // rawasi:end spreadsheets
  // rawasi:feature invoicing
  /** Issuing needs the seller's legal details first (`meta.gaps`): the invoicing settings. */
  INVOICING_SELLER_INCOMPLETE: 'INVOICING_SELLER_INCOMPLETE',
  /** An issued invoice never changes: correct it with a credit note. */
  INVOICING_NOT_DRAFT: 'INVOICING_NOT_DRAFT',
  /** A credit note corrects an issued invoice, not a draft or another credit note. */
  INVOICING_NOT_CREDITABLE: 'INVOICING_NOT_CREDITABLE',
  /** The credit notes would come to more than the invoice (`meta.left`, in halalas). */
  INVOICING_CREDIT_TOO_LARGE: 'INVOICING_CREDIT_TOO_LARGE',
  /** An untaxed line's reason is missing or wrong: `field` says which, `meta.reason` why. */
  INVOICING_EXEMPTION_INVALID: 'INVOICING_EXEMPTION_INVALID',
  /** Only a document waiting for ZATCA is sent again. */
  INVOICING_NOT_PENDING: 'INVOICING_NOT_PENDING',
  /** A draft has no number or QR yet: issue it first. */
  INVOICING_NOT_ISSUED: 'INVOICING_NOT_ISSUED',
  /** No Chromium for the PDF (PDF_CHROMIUM_PATH): print it from the web app instead. */
  INVOICING_PDF_UNAVAILABLE: 'INVOICING_PDF_UNAVAILABLE',
  /** No address to send it to: give one, or the buyer's email on the invoice. */
  INVOICING_NO_EMAIL: 'INVOICING_NO_EMAIL',
  // ZATCA's refusals, as @rawasi/zatca names them.
  ...ZATCA_ERROR_CODES,
  // rawasi:end invoicing
  // rawasi:feature connections
  /** A program is given only what its person holds there, and never what only a person may do. */
  PERMISSION_NOT_GRANTABLE: 'PERMISSION_NOT_GRANTABLE',
  /** A program does more only by the word of the person it acts for. */
  CONNECTION_NOT_YOURS: 'CONNECTION_NOT_YOURS',
  /** What an app asked to connect with is not a request it can have made: start again from it. */
  CONNECT_REQUEST_INVALID: 'CONNECT_REQUEST_INVALID',
  // rawasi:end connections
  // rawasi:feature notifications
  /** A notification that always goes out on this channel: it cannot be turned off. */
  NOTIFICATION_NOT_OPTIONAL: 'NOTIFICATION_NOT_OPTIONAL',
  // rawasi:end notifications
  // rawasi:feature assistant|visitor-chat|articles
  /** No AI model is set: in the admin, or AI_PROVIDER. */
  AI_DISABLED: 'AI_DISABLED',
  /** What the AI may cost this month is spent: this feature's limit, or the whole app's. */
  AI_LIMIT_REACHED: 'AI_LIMIT_REACHED',
  /** The model's provider refused or did not answer (`meta.status` is its own): try again. */
  AI_PROVIDER_ERROR: 'AI_PROVIDER_ERROR',
  // rawasi:end assistant|visitor-chat|articles
  // rawasi:feature visitor-chat
  /** The site's chat with its visitors is off. */
  CHAT_OFF: 'CHAT_OFF',
  /** This chat, this visitor or the whole site has no more questions today: leave a number. */
  CHAT_ENOUGH: 'CHAT_ENOUGH',
  // rawasi:end visitor-chat
  // rawasi:feature articles
  /** The article is published, rejected or failed: nothing is to be decided. */
  ARTICLE_NOT_WAITING: 'ARTICLE_NOT_WAITING',
  /** The model is writing it now: look again in a few minutes. */
  ARTICLE_BEING_WRITTEN: 'ARTICLE_BEING_WRITTEN',
  /** As many articles as a day takes were asked for (`meta.most`). */
  ARTICLES_ENOUGH: 'ARTICLES_ENOUGH',
  /** A source's address is not one on the open web: `https`, and no private place. */
  ADDRESS_NOT_ALLOWED: 'ADDRESS_NOT_ALLOWED',
  // rawasi:end articles
  // rawasi:feature assistant
  /** The assistant is off: no AI model is set. */
  ASSISTANT_DISABLED: 'ASSISTANT_DISABLED',
  /** The organization spent its tokens for this month (AI_MONTHLY_TOKENS). */
  ASSISTANT_BUDGET_EXCEEDED: 'ASSISTANT_BUDGET_EXCEEDED',
  /** No change waits for a Yes, or another one does (`meta.pending`). */
  ASSISTANT_NO_PROPOSAL: 'ASSISTANT_NO_PROPOSAL',
  // rawasi:end assistant
  // rawasi:feature whatsapp
  /** The organization has no WhatsApp number yet: connect one in its settings. */
  WHATSAPP_NOT_CONNECTED: 'WHATSAPP_NOT_CONNECTED',
  /** Meta refused the number or its token when connecting (`meta.code` is Meta's). */
  WHATSAPP_NUMBER_REFUSED: 'WHATSAPP_NUMBER_REFUSED',
  /** Another organization has connected this number. */
  WHATSAPP_NUMBER_TAKEN: 'WHATSAPP_NUMBER_TAKEN',
  // Free text after the 24 hours, and Meta refusing a message, as @rawasi/nest-whatsapp names them.
  ...WHATSAPP_ERROR_CODES,
  // rawasi:end whatsapp
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

/** `AppError` typed to this app's codes. */
export const AppError = appErrorFor<ErrorCode>();
