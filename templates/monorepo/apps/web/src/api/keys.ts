/* TanStack Query keys: a change invalidates the lists it shows up in. */
export const keys = {
  // rawasi:feature organizations
  organization: ['organization'] as const,
  members: ['members'] as const,
  teams: ['teams'] as const,
  trash: ['trash'] as const,
  roles: ['roles'] as const,
  permissions: ['roles', 'permissions'] as const,
  invitations: ['invitations'] as const,
  // rawasi:end organizations
  // rawasi:feature accounts
  signUp: ['sign-up'] as const,
  // The platform's: every account, the staff roles (and every organization).
  // rawasi:feature organizations
  organizations: ['platform', 'organizations'] as const,
  // rawasi:end organizations
  users: ['platform', 'users'] as const,
  staffRoles: ['platform', 'roles'] as const,
  integrations: ['integrations'] as const,
  platformTrash: ['platform', 'trash'] as const,
  problems: ['platform', 'problems'] as const,
  staffPermissions: ['platform', 'roles', 'permissions'] as const,
  sessions: ['sessions'] as const,
  passkeys: ['passkeys'] as const,
  // rawasi:end accounts
  // rawasi:feature billing
  subscription: ['subscription'] as const,
  plans: ['subscription', 'plans'] as const,
  subscriptionInvoices: ['subscription', 'invoices'] as const,
  // rawasi:end billing
  // rawasi:feature payment-links
  paymentLinks: ['payment-links'] as const,
  // rawasi:end payment-links
  // rawasi:feature webhooks
  webhooks: ['webhooks'] as const,
  // rawasi:end webhooks
  // rawasi:feature approvals
  approvals: ['approvals'] as const,
  approvalTypes: ['approval-types'] as const,
  // rawasi:end approvals
  // rawasi:feature cms
  cms: {
    pages: ['cms', 'pages'] as const,
    posts: ['cms', 'posts'] as const,
    categories: ['cms', 'categories'] as const,
    media: ['cms', 'media'] as const,
    menus: ['cms', 'menus'] as const,
    settings: ['cms', 'settings'] as const,
    sharedSections: ['cms', 'shared-sections'] as const,
    forms: ['cms', 'forms'] as const,
    messages: ['cms', 'messages'] as const,
    redirects: ['cms', 'redirects'] as const,
    missingPaths: ['cms', 'missing-paths'] as const,
    visits: ['cms', 'visits'] as const,
    sections: ['cms', 'sections'] as const,
    look: ['cms', 'look'] as const,
    seo: ['cms', 'seo'] as const,
    links: ['cms', 'links'] as const,
    options: ['cms', 'options'] as const,
    tracking: ['cms', 'tracking'] as const,
    calendar: ['cms', 'calendar'] as const,
    checklist: ['cms', 'checklist'] as const,
    words: ['cms', 'words'] as const,
    /** What the public sees of the site: its name, logo and look. */
    site: ['site'] as const,
  },
  // rawasi:end cms
  // rawasi:feature marketing
  marketing: ['marketing'] as const,
  // rawasi:end marketing
  // rawasi:feature follow-ups
  followUps: ['follow-ups'] as const,
  // rawasi:end follow-ups
  // rawasi:feature audit
  audit: ['audit'] as const,
  // rawasi:end audit
  // rawasi:feature attachments
  attachments: ['attachments'] as const,
  // rawasi:end attachments
  // rawasi:feature spreadsheets
  sheetImports: ['sheet-imports'] as const,
  // rawasi:end spreadsheets
  // rawasi:feature invoicing
  invoicing: ['invoicing'] as const,
  // rawasi:end invoicing
  // rawasi:feature notifications
  notifications: ['notifications'] as const,
  // rawasi:end notifications
  // rawasi:feature assistant|visitor-chat|articles
  ai: ['ai'] as const,
  // rawasi:end assistant|visitor-chat|articles
  // rawasi:feature visitor-chat
  visitorChat: ['visitor-chat'] as const,
  // rawasi:end visitor-chat
  // rawasi:feature articles
  articles: ['articles'] as const,
  // rawasi:end articles
  // rawasi:feature assistant
  assistant: ['assistant'] as const,
  // rawasi:end assistant
  // rawasi:feature connections
  connections: ['connections'] as const,
  // rawasi:feature organizations
  platformConnections: ['platform', 'connections'] as const,
  // rawasi:end organizations
  // rawasi:end connections
  // rawasi:feature whatsapp
  whatsapp: ['whatsapp'] as const,
  // rawasi:end whatsapp
  // rawasi:keys — `pnpm rawasi make:page` adds each page's key above this line
};
// rawasi:feature accounts

/** Where what is deleted goes: read again after a delete. */
export const TRASHES = [
  // rawasi:feature organizations
  keys.trash,
  // rawasi:end organizations
  keys.platformTrash,
];
// rawasi:end accounts
