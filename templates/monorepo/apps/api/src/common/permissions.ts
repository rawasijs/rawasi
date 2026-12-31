import {
  catalogKeys,
  CRUD_ACTIONS,
  // rawasi:feature organizations
  organizationKeys,
  // rawasi:end organizations
  peopleOnlyKeys,
  platformKeys,
  type PermissionResource,
} from '@rawasi/shared';

/**
 * Every permission in the app, one entry per resource. A new feature adds its resource here
 * first; every route then names its key with `@RequirePermissions('<resource>:<action>')`.
 * Labels feed the role editors' permission pickers.
 * rawasi:feature organizations
 *
 * Two kinds of keys. **Organization keys** (the default) are held through a role inside each
 * organization, which that organization's own people edit: every route naming one acts in the
 * organization sent in `x-organization-id`. **Platform keys** (`platform`) are held only by the
 * app's own staff (their staff role, or `isAdmin`): the site's content, every organization,
 * every account. A staff role's organization keys count in every organization: support.
 * rawasi:end organizations
 */
export const PERMISSION_CATALOG: readonly PermissionResource[] = [
  // rawasi:feature organizations
  // Inside each organization.
  {
    resource: 'organization',
    label: { ar: 'بيانات المنشأة', en: 'Organization details' },
    actions: ['view', 'update'],
    peopleOnly: ['update'],
  },
  {
    resource: 'members',
    label: { ar: 'الأعضاء والدعوات', en: 'Members and invitations' },
    // create: invite; update: change a member's role; delete: remove a member, cancel an invitation.
    actions: CRUD_ACTIONS,
    peopleOnly: ['create', 'update', 'delete'],
  },
  {
    resource: 'roles',
    label: { ar: 'الأدوار والصلاحيات', en: 'Roles and permissions' },
    actions: CRUD_ACTIONS,
    peopleOnly: ['create', 'update', 'delete'],
  },
  {
    resource: 'teams',
    label: { ar: 'الفرق', en: 'Teams' },
    actions: CRUD_ACTIONS,
  },
  // rawasi:end organizations
  // rawasi:feature billing
  {
    resource: 'subscriptions',
    label: { ar: 'الاشتراك', en: 'Subscription' },
    // view and update: the organization's own subscription; manage: everyone's, for the staff.
    actions: ['view', 'update', 'manage'],
    peopleOnly: ['update', 'manage'],
    platform: ['manage'],
  },
  // rawasi:end billing
  // rawasi:feature organizations
  // What was deleted in the organization (modules/trash), besides each record's own keys: seeing
  // one needs its `view`, bringing it back or deleting it for good its `delete`.
  {
    resource: 'trash',
    label: { ar: 'المحذوفات', en: 'Deleted records' },
    actions: ['view', 'update'],
    peopleOnly: ['update'],
  },
  // rawasi:end organizations
  // rawasi:feature audit
  {
    resource: 'audit',
    label: { ar: 'سجل النشاطات', en: 'Activity log' },
    actions: ['view'],
  },
  // rawasi:end audit
  // rawasi:feature attachments
  {
    resource: 'attachments',
    label: { ar: 'المرفقات', en: 'Attachments' },
    actions: ['view', 'create', 'delete'],
  },
  // rawasi:end attachments
  // rawasi:feature spreadsheets
  // Lists in and out as files (modules/spreadsheets), besides each module's own keys: importing
  // also needs its `create`, exporting its `view`.
  {
    resource: 'spreadsheets',
    label: { ar: 'الاستيراد والتصدير', en: 'Import and export' },
    actions: ['import', 'export'],
  },
  // rawasi:end spreadsheets
  // rawasi:feature invoicing
  // Tax invoices (modules/invoicing): issuing is its own key, since an issued invoice is final.
  {
    resource: 'invoicing-invoices',
    label: { ar: 'الفواتير الضريبية', en: 'Tax invoices' },
    actions: [...CRUD_ACTIONS, 'issue'],
  },
  {
    resource: 'invoicing-settings',
    label: { ar: 'بيانات البائع والربط مع زاتكا', en: 'Seller details and ZATCA' },
    actions: ['view', 'update'],
    peopleOnly: ['update'],
  },
  // rawasi:end invoicing
  // rawasi:feature payment-links
  // Amounts asked of customers (modules/payment-links): `update` writes down a transfer or cancels,
  // `refund` gives money back. Both, and the gateway's keys, are a person's to do.
  {
    resource: 'payment-links',
    label: { ar: 'روابط الدفع', en: 'Payment links' },
    actions: ['view', 'create', 'update', 'refund'],
    peopleOnly: ['update', 'refund'],
  },
  {
    resource: 'payment-link-settings',
    label: { ar: 'بوابة روابط الدفع', en: 'The payment links’ gateway' },
    actions: ['view', 'update'],
    peopleOnly: ['update'],
  },
  // rawasi:end payment-links
  // rawasi:feature webhooks
  // Other systems told of what happens (modules/webhooks): where to, and of what, is a person's to say.
  {
    resource: 'webhooks',
    label: { ar: 'إشعارات الأنظمة الأخرى', en: 'Webhooks' },
    actions: ['view', 'create', 'update', 'delete'],
    peopleOnly: ['create', 'update', 'delete'],
  },
  // rawasi:end webhooks
  // rawasi:feature approvals
  // Requests that need others to agree (modules/approvals): `view` is one's own and those that wait
  // for them, `view-all` everyone's. Whoever a step names decides on it, by that alone.
  {
    resource: 'approvals',
    label: { ar: 'الموافقات', en: 'Approvals' },
    actions: ['view', 'create', 'view-all'],
  },
  {
    resource: 'approval-types',
    label: { ar: 'أنواع الطلبات ومسار الموافقة', en: 'Kinds of requests and their approvals' },
    actions: CRUD_ACTIONS,
    peopleOnly: ['create', 'update', 'delete'],
  },
  // rawasi:end approvals
  // rawasi:feature assistant
  // The assistant: it reads and proposes through the routes the person may call, as them.
  {
    resource: 'assistant',
    label: { ar: 'المساعد الذكي', en: 'The assistant' },
    actions: ['use'],
    peopleOnly: ['use'],
  },
  // rawasi:end assistant
  // rawasi:feature whatsapp
  // WhatsApp (modules/whatsapp): reading the conversations, replying, and the number itself.
  {
    resource: 'whatsapp',
    label: { ar: 'محادثات واتساب', en: 'WhatsApp conversations' },
    actions: ['view', 'send'],
  },
  {
    resource: 'whatsapp-settings',
    label: { ar: 'رقم واتساب', en: 'WhatsApp number' },
    actions: ['view', 'update'],
    peopleOnly: ['update'],
  },
  // rawasi:end whatsapp
  // rawasi:feature connections
  // Outside programs (modules/connections): Claude, ChatGPT, Gemini, the company's other systems.
  // Only a person connects one, says what it may do, or ends it.
  {
    resource: 'connections',
    label: { ar: 'ربط البرامج', en: 'Connected programs' },
    actions: CRUD_ACTIONS,
    peopleOnly: CRUD_ACTIONS,
  },
  // rawasi:end connections
  // The app's own features: `pnpm rawasi make:module` adds them here.
  // rawasi:catalog — `pnpm rawasi make:module` adds resources above this line

  // For the people who run the app.
  // rawasi:feature organizations
  {
    resource: 'organizations',
    label: { ar: 'كل المنشآت', en: 'All organizations' },
    actions: ['view', 'create', 'update'],
    peopleOnly: ['create', 'update'],
    platform: ['view', 'create', 'update'],
  },
  // rawasi:end organizations
  {
    resource: 'users',
    label: { ar: 'كل الحسابات', en: 'All accounts' },
    actions: CRUD_ACTIONS,
    peopleOnly: ['create', 'update', 'delete'],
    platform: CRUD_ACTIONS,
  },
  // Who sends the emails and the texts, and takes the payments: its keys are typed by a person, never a program.
  {
    resource: 'integrations',
    label: {
      ar: 'خدمات التطبيق (البريد والرسائل والدفع)',
      en: 'App services (email, SMS, payments)',
    },
    actions: ['view', 'update'],
    peopleOnly: ['update'],
    platform: ['view', 'update'],
  },
  // What was deleted of the app's own (its site, its settings), besides each record's own keys.
  {
    resource: 'platform-trash',
    label: { ar: 'محذوفات التطبيق', en: 'Deleted records of the app' },
    actions: ['view', 'update'],
    peopleOnly: ['update'],
    platform: ['view', 'update'],
  },
  // What broke in the app, its jobs, its backups (modules/problems): whoever sees them is told.
  {
    resource: 'problems',
    label: { ar: 'الأعطال والنسخ الاحتياطي', en: 'Problems and backups' },
    actions: ['view', 'update'],
    platform: ['view', 'update'],
  },
  // rawasi:feature connections
  // rawasi:feature organizations
  {
    resource: 'platform-connections',
    label: { ar: 'برامج فريق التشغيل', en: 'The staff’s programs' },
    actions: CRUD_ACTIONS,
    peopleOnly: CRUD_ACTIONS,
    platform: CRUD_ACTIONS,
  },
  // rawasi:end organizations
  // rawasi:end connections
  // rawasi:feature notifications
  {
    resource: 'notification-log',
    label: { ar: 'سجل الرسائل المرسلة', en: 'Messages sent' },
    actions: ['view'],
    platform: ['view'],
  },
  // rawasi:end notifications
  {
    resource: 'staff-roles',
    label: { ar: 'أدوار فريق التشغيل', en: 'Staff roles' },
    actions: CRUD_ACTIONS,
    peopleOnly: ['create', 'update', 'delete'],
    platform: CRUD_ACTIONS,
  },
  // rawasi:feature cms
  // The site's content (modules/cms): publishing is its own key, so writers can draft and
  // editors decide what goes public.
  {
    resource: 'cms-pages',
    label: { ar: 'صفحات الموقع', en: 'Site pages' },
    actions: [...CRUD_ACTIONS, 'publish'],
    peopleOnly: ['delete', 'publish'],
    platform: [...CRUD_ACTIONS, 'publish'],
  },
  {
    resource: 'cms-posts',
    label: { ar: 'المقالات والأخبار', en: 'Posts' },
    actions: [...CRUD_ACTIONS, 'publish'],
    peopleOnly: ['delete', 'publish'],
    platform: [...CRUD_ACTIONS, 'publish'],
  },
  {
    resource: 'cms-categories',
    label: { ar: 'تصنيفات المقالات', en: 'Post categories' },
    actions: CRUD_ACTIONS,
    platform: CRUD_ACTIONS,
  },
  {
    resource: 'cms-media',
    label: { ar: 'مكتبة الوسائط', en: 'Media library' },
    actions: CRUD_ACTIONS,
    peopleOnly: ['delete'],
    platform: CRUD_ACTIONS,
  },
  {
    resource: 'cms-menus',
    label: { ar: 'قوائم الموقع', en: 'Site menus' },
    actions: ['view', 'update'],
    peopleOnly: ['update'],
    platform: ['view', 'update'],
  },
  // Every page of the site's settings has a key of its own: whoever sees to search results need
  // not touch the site's identity, nor whoever keeps its contact details.
  {
    resource: 'cms-look',
    label: { ar: 'هوية الموقع والهيدر والفوتر', en: 'Identity, header and footer' },
    actions: ['view', 'update'],
    peopleOnly: ['update'],
    platform: ['view', 'update'],
  },
  {
    resource: 'cms-options',
    label: { ar: 'خيارات الموقع', en: 'Site options' },
    actions: ['view', 'update'],
    peopleOnly: ['update'],
    platform: ['view', 'update'],
  },
  {
    resource: 'cms-words',
    label: { ar: 'كلمات الموقع', en: 'The site’s own words' },
    actions: ['view', 'update'],
    peopleOnly: ['update'],
    platform: ['view', 'update'],
  },
  {
    resource: 'cms-seo',
    label: { ar: 'الظهور في البحث', en: 'Search results' },
    actions: ['view', 'update'],
    peopleOnly: ['update'],
    platform: ['view', 'update'],
  },
  {
    resource: 'cms-tracking',
    label: { ar: 'البكسل والتحليلات', en: 'Pixels and analytics' },
    actions: ['view', 'update'],
    peopleOnly: ['update'],
    platform: ['view', 'update'],
  },
  {
    resource: 'cms-settings',
    label: { ar: 'بيانات الموقع والتواصل', en: 'Site details and contact' },
    actions: ['view', 'update'],
    peopleOnly: ['update'],
    platform: ['view', 'update'],
  },
  {
    resource: 'cms-redirects',
    label: { ar: 'تحويلات العناوين', en: 'Redirects' },
    actions: CRUD_ACTIONS,
    peopleOnly: ['create', 'update', 'delete'],
    platform: CRUD_ACTIONS,
  },
  // On the site at once wherever it is shown: whoever changes one publishes.
  {
    resource: 'cms-shared-sections',
    label: { ar: 'الأقسام المشتركة', en: 'Shared sections' },
    actions: CRUD_ACTIONS,
    peopleOnly: ['create', 'update', 'delete'],
    platform: CRUD_ACTIONS,
  },
  {
    resource: 'cms-forms',
    label: { ar: 'نماذج الموقع', en: 'Site forms' },
    actions: CRUD_ACTIONS,
    peopleOnly: ['delete'],
    platform: CRUD_ACTIONS,
  },
  {
    resource: 'cms-messages',
    label: { ar: 'رسائل الموقع', en: 'Site messages' },
    actions: ['view', 'update', 'delete'],
    peopleOnly: ['delete'],
    platform: ['view', 'update', 'delete'],
  },
  // rawasi:end cms
  // rawasi:feature marketing
  // What marketing costs and brings, and the ad platforms told of it (modules/marketing). A
  // campaign's page is a page of the site: `cms-pages`.
  {
    resource: 'marketing',
    label: { ar: 'نتائج التسويق', en: 'Marketing report' },
    actions: ['view'],
    platform: ['view'],
  },
  {
    resource: 'marketing-connections',
    label: { ar: 'ربط منصات الإعلانات', en: 'Ad platforms' },
    actions: ['view', 'update'],
    peopleOnly: ['update'],
    platform: ['view', 'update'],
  },
  {
    resource: 'marketing-spends',
    label: { ar: 'الإنفاق الإعلاني', en: 'Ad spend' },
    actions: CRUD_ACTIONS,
    peopleOnly: ['delete'],
    platform: CRUD_ACTIONS,
  },
  // rawasi:end marketing
  // rawasi:feature follow-ups
  // Who goes back to a record, when, and what was said (modules/follow-ups): besides the record's
  // own `view`, without which nobody sees that it is followed.
  {
    resource: 'follow-ups',
    label: { ar: 'المتابعات', en: 'Follow-ups' },
    actions: ['view', 'update'],
    platform: ['view', 'update'],
  },
  // rawasi:end follow-ups
  // rawasi:feature assistant|visitor-chat|articles
  // The AI model the whole app uses and its key, and what it costs (modules/ai).
  {
    resource: 'ai-settings',
    label: { ar: 'نموذج الذكاء الاصطناعي', en: 'AI model' },
    actions: ['view', 'update'],
    peopleOnly: ['update'],
    platform: ['view', 'update'],
  },
  {
    resource: 'ai-usage',
    label: { ar: 'تكلفة الذكاء الاصطناعي', en: 'AI cost' },
    actions: ['view', 'update'],
    peopleOnly: ['update'],
    platform: ['view', 'update'],
  },
  // rawasi:end assistant|visitor-chat|articles
  // rawasi:feature visitor-chat
  // The site's chat with its visitors (modules/visitor-chat): what they asked, and how it is set.
  {
    resource: 'visitor-chat',
    label: { ar: 'محادثات زوار الموقع', en: 'Chats with the site’s visitors' },
    actions: ['view', 'delete'],
    peopleOnly: ['delete'],
    platform: ['view', 'delete'],
  },
  {
    resource: 'visitor-chat-settings',
    label: { ar: 'إعدادات محادثة الزوار', en: 'Visitor chat settings' },
    actions: ['view', 'update'],
    peopleOnly: ['update'],
    platform: ['view', 'update'],
  },
  // rawasi:end visitor-chat
  // rawasi:feature articles
  // The articles the model writes for the site (modules/articles): the plan and its sources, and
  // asking for one. Publishing one is publishing a post.
  {
    resource: 'cms-articles',
    label: { ar: 'المقالات الآلية', en: 'Articles written by AI' },
    actions: ['view', 'update', 'write'],
    peopleOnly: ['update', 'write'],
    platform: ['view', 'update', 'write'],
  },
  // rawasi:end articles
];

/** A part of the app the resources belong to, as its menu groups them. */
export interface PermissionSection {
  key: string;
  label: { ar: string; en: string };
  resources: readonly string[];
}

/** The app's own features, those the generator adds among them: whatever no section below names. */
const APP_SECTION: PermissionSection = {
  key: 'app',
  label: { ar: 'العمل', en: 'Work' },
  resources: [],
};

/** How the role and person editors group the permissions. */
export const PERMISSION_SECTIONS: readonly PermissionSection[] = [
  APP_SECTION,
  // rawasi:feature cms
  {
    key: 'content',
    label: { ar: 'محتوى الموقع', en: 'The site’s content' },
    resources: [
      'cms-pages',
      'cms-shared-sections',
      'cms-posts',
      'cms-categories',
      'cms-media',
      'cms-forms',
      'cms-messages',
    ],
  },
  {
    key: 'site',
    label: { ar: 'إعدادات الموقع', en: 'The site’s settings' },
    resources: [
      'cms-look',
      'cms-menus',
      'cms-options',
      'cms-words',
      'cms-settings',
      'cms-seo',
      'cms-tracking',
      'cms-redirects',
    ],
  },
  // rawasi:end cms
  // rawasi:feature marketing
  {
    key: 'marketing',
    label: { ar: 'التسويق', en: 'Marketing' },
    resources: ['marketing', 'marketing-spends', 'marketing-connections'],
  },
  // rawasi:end marketing
  // rawasi:feature assistant|visitor-chat|articles
  {
    key: 'ai',
    label: { ar: 'الذكاء الاصطناعي', en: 'AI' },
    resources: [
      // rawasi:feature assistant
      'assistant',
      // rawasi:end assistant
      'ai-settings',
      'ai-usage',
      // rawasi:feature visitor-chat
      'visitor-chat',
      'visitor-chat-settings',
      // rawasi:end visitor-chat
      // rawasi:feature articles
      'cms-articles',
      // rawasi:end articles
    ],
  },
  // rawasi:end assistant|visitor-chat|articles
  {
    key: 'team',
    label: { ar: 'الفريق والإدارة', en: 'People and administration' },
    resources: [
      // rawasi:feature organizations
      'organization',
      'members',
      'roles',
      'teams',
      'trash',
      'organizations',
      // rawasi:end organizations
      // rawasi:feature billing
      'subscriptions',
      // rawasi:end billing
      'users',
      'staff-roles',
      'integrations',
      'problems',
      'platform-trash',
      // rawasi:feature connections
      'connections',
      // rawasi:feature organizations
      'platform-connections',
      // rawasi:end organizations
      // rawasi:end connections
      // rawasi:feature notifications
      'notification-log',
      // rawasi:end notifications
      // rawasi:feature audit
      'audit',
      // rawasi:end audit
    ],
  },
];

/** The part of the app a resource belongs to. */
export const sectionOf = (resource: string): PermissionSection =>
  PERMISSION_SECTIONS.find((s) => s.resources.includes(resource)) ?? APP_SECTION;

/** The catalogue in its sections' order: what the editors list. */
export const CATALOG_BY_SECTION: readonly PermissionResource[] = PERMISSION_SECTIONS.flatMap((s) =>
  PERMISSION_CATALOG.filter((r) => sectionOf(r.resource) === s),
);

/** A kind of record as people call it: the words of its permissions; its key where it has none. */
export const labelOf = (resource: string): { ar: string; en: string } => {
  const label = PERMISSION_CATALOG.find((r) => r.resource === resource)?.label;
  return { ar: label?.ar ?? resource, en: label?.en ?? label?.ar ?? resource };
};

export const isResource = (name: string): boolean =>
  PERMISSION_CATALOG.some((r) => r.resource === name);

export const PERMISSION_KEYS: readonly string[] = catalogKeys(PERMISSION_CATALOG);
export const PEOPLE_ONLY: readonly string[] = peopleOnlyKeys(PERMISSION_CATALOG);
// rawasi:feature organizations
/** What a role inside an organization may hold. */
export const ORGANIZATION_KEYS: readonly string[] = organizationKeys(PERMISSION_CATALOG);
// rawasi:end organizations
// rawasi:feature organizations
/** What a new organization's members start with: to look, and to ask for what others approve. */
export const forMember = (key: string): boolean =>
  // rawasi:feature approvals
  key === 'approvals:create' ||
  // rawasi:end approvals
  key.endsWith(':view');
// rawasi:end organizations
/** What only the app's staff hold. */
export const PLATFORM_KEYS: readonly string[] = platformKeys(PERMISSION_CATALOG);

export const PERMISSIONS = {
  // rawasi:feature organizations
  organization: { view: 'organization:view', update: 'organization:update' },
  members: {
    view: 'members:view',
    create: 'members:create',
    update: 'members:update',
    delete: 'members:delete',
  },
  roles: {
    view: 'roles:view',
    create: 'roles:create',
    update: 'roles:update',
    delete: 'roles:delete',
  },
  teams: {
    view: 'teams:view',
    create: 'teams:create',
    update: 'teams:update',
    delete: 'teams:delete',
  },
  trash: { view: 'trash:view', update: 'trash:update' },
  // rawasi:end organizations
  // rawasi:feature billing
  subscriptions: {
    view: 'subscriptions:view',
    update: 'subscriptions:update',
    manage: 'subscriptions:manage',
  },
  // rawasi:end billing
  // rawasi:feature audit
  audit: { view: 'audit:view' },
  // rawasi:end audit
  // rawasi:feature attachments
  attachments: {
    view: 'attachments:view',
    create: 'attachments:create',
    delete: 'attachments:delete',
  },
  // rawasi:end attachments
  // rawasi:feature spreadsheets
  spreadsheets: { import: 'spreadsheets:import', export: 'spreadsheets:export' },
  // rawasi:end spreadsheets
  // rawasi:feature payment-links
  paymentLinks: {
    view: 'payment-links:view',
    create: 'payment-links:create',
    update: 'payment-links:update',
    refund: 'payment-links:refund',
  },
  paymentLinkSettings: {
    view: 'payment-link-settings:view',
    update: 'payment-link-settings:update',
  },
  // rawasi:end payment-links
  // rawasi:feature webhooks
  webhooks: {
    view: 'webhooks:view',
    create: 'webhooks:create',
    update: 'webhooks:update',
    delete: 'webhooks:delete',
  },
  // rawasi:end webhooks
  // rawasi:feature approvals
  approvals: {
    view: 'approvals:view',
    create: 'approvals:create',
    viewAll: 'approvals:view-all',
  },
  approvalTypes: {
    view: 'approval-types:view',
    create: 'approval-types:create',
    update: 'approval-types:update',
    delete: 'approval-types:delete',
  },
  // rawasi:end approvals
  // rawasi:feature connections
  connections: {
    view: 'connections:view',
    create: 'connections:create',
    update: 'connections:update',
    delete: 'connections:delete',
  },
  // rawasi:feature organizations
  platformConnections: {
    view: 'platform-connections:view',
    create: 'platform-connections:create',
    update: 'platform-connections:update',
    delete: 'platform-connections:delete',
  },
  // rawasi:end organizations
  // rawasi:end connections
  // rawasi:feature notifications
  notificationLog: { view: 'notification-log:view' },
  // rawasi:end notifications
  // rawasi:feature assistant|visitor-chat|articles
  aiSettings: { view: 'ai-settings:view', update: 'ai-settings:update' },
  aiUsage: { view: 'ai-usage:view', update: 'ai-usage:update' },
  // rawasi:end assistant|visitor-chat|articles
  // rawasi:feature visitor-chat
  visitorChat: { view: 'visitor-chat:view', delete: 'visitor-chat:delete' },
  visitorChatSettings: {
    view: 'visitor-chat-settings:view',
    update: 'visitor-chat-settings:update',
  },
  // rawasi:end visitor-chat
  // rawasi:feature articles
  cmsArticles: {
    view: 'cms-articles:view',
    update: 'cms-articles:update',
    write: 'cms-articles:write',
  },
  // rawasi:end articles
  // rawasi:feature assistant
  assistant: { use: 'assistant:use' },
  // rawasi:end assistant
  // rawasi:feature whatsapp
  whatsapp: { view: 'whatsapp:view', send: 'whatsapp:send' },
  whatsappSettings: { view: 'whatsapp-settings:view', update: 'whatsapp-settings:update' },
  // rawasi:end whatsapp
  // rawasi:feature invoicing
  invoicingInvoices: {
    view: 'invoicing-invoices:view',
    create: 'invoicing-invoices:create',
    update: 'invoicing-invoices:update',
    delete: 'invoicing-invoices:delete',
    issue: 'invoicing-invoices:issue',
  },
  invoicingSettings: { view: 'invoicing-settings:view', update: 'invoicing-settings:update' },
  // rawasi:end invoicing
  // rawasi:feature organizations
  organizations: {
    view: 'organizations:view',
    create: 'organizations:create',
    update: 'organizations:update',
  },
  // rawasi:end organizations
  users: {
    view: 'users:view',
    create: 'users:create',
    update: 'users:update',
    delete: 'users:delete',
  },
  platformTrash: { view: 'platform-trash:view', update: 'platform-trash:update' },
  problems: { view: 'problems:view', update: 'problems:update' },
  integrations: { view: 'integrations:view', update: 'integrations:update' },
  staffRoles: {
    view: 'staff-roles:view',
    create: 'staff-roles:create',
    update: 'staff-roles:update',
    delete: 'staff-roles:delete',
  },
  // rawasi:feature cms
  cmsPages: {
    view: 'cms-pages:view',
    create: 'cms-pages:create',
    update: 'cms-pages:update',
    delete: 'cms-pages:delete',
    publish: 'cms-pages:publish',
  },
  cmsPosts: {
    view: 'cms-posts:view',
    create: 'cms-posts:create',
    update: 'cms-posts:update',
    delete: 'cms-posts:delete',
    publish: 'cms-posts:publish',
  },
  cmsCategories: {
    view: 'cms-categories:view',
    create: 'cms-categories:create',
    update: 'cms-categories:update',
    delete: 'cms-categories:delete',
  },
  cmsMedia: {
    view: 'cms-media:view',
    create: 'cms-media:create',
    update: 'cms-media:update',
    delete: 'cms-media:delete',
  },
  cmsMenus: { view: 'cms-menus:view', update: 'cms-menus:update' },
  cmsLook: { view: 'cms-look:view', update: 'cms-look:update' },
  cmsOptions: { view: 'cms-options:view', update: 'cms-options:update' },
  cmsWords: { view: 'cms-words:view', update: 'cms-words:update' },
  cmsSeo: { view: 'cms-seo:view', update: 'cms-seo:update' },
  cmsTracking: { view: 'cms-tracking:view', update: 'cms-tracking:update' },
  cmsSettings: { view: 'cms-settings:view', update: 'cms-settings:update' },
  cmsRedirects: {
    view: 'cms-redirects:view',
    create: 'cms-redirects:create',
    update: 'cms-redirects:update',
    delete: 'cms-redirects:delete',
  },
  cmsSharedSections: {
    view: 'cms-shared-sections:view',
    create: 'cms-shared-sections:create',
    update: 'cms-shared-sections:update',
    delete: 'cms-shared-sections:delete',
  },
  cmsForms: {
    view: 'cms-forms:view',
    create: 'cms-forms:create',
    update: 'cms-forms:update',
    delete: 'cms-forms:delete',
  },
  cmsMessages: {
    view: 'cms-messages:view',
    update: 'cms-messages:update',
    delete: 'cms-messages:delete',
  },
  // rawasi:end cms
  // rawasi:feature marketing
  marketing: { view: 'marketing:view' },
  marketingConnections: {
    view: 'marketing-connections:view',
    update: 'marketing-connections:update',
  },
  marketingSpends: {
    view: 'marketing-spends:view',
    create: 'marketing-spends:create',
    update: 'marketing-spends:update',
    delete: 'marketing-spends:delete',
  },
  // rawasi:end marketing
  // rawasi:feature follow-ups
  followUps: { view: 'follow-ups:view', update: 'follow-ups:update' },
  // rawasi:end follow-ups
  // rawasi:permissions — `pnpm rawasi make:module` adds keys above this line
} as const;
