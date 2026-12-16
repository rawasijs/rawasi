import { catalogKeys, CRUD_ACTIONS, peopleOnlyKeys, type PermissionResource } from '@rawasi/shared';

/**
 * Every permission in the app, one entry per resource. A new feature adds its resource here
 * first; every route then names its key with `@RequirePermissions('<resource>:<action>')`.
 * Labels feed the role editor's permission picker.
 */
export const PERMISSION_CATALOG: readonly PermissionResource[] = [
  {
    resource: 'users',
    label: { ar: 'المستخدمون', en: 'Users' },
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
    resource: 'subscriptions',
    label: { ar: 'الاشتراك', en: 'Subscription' },
    // view and update: a person's own subscription; manage: everyone's, for those who run the app.
    actions: ['view', 'update', 'manage'],
    peopleOnly: ['update', 'manage'],
  },
  // The site's content (modules/cms): publishing is its own key, so writers can draft and
  // editors decide what goes public.
  {
    resource: 'cms-pages',
    label: { ar: 'صفحات الموقع', en: 'Site pages' },
    actions: [...CRUD_ACTIONS, 'publish'],
    peopleOnly: ['delete', 'publish'],
  },
  {
    resource: 'cms-posts',
    label: { ar: 'المقالات والأخبار', en: 'Posts' },
    actions: [...CRUD_ACTIONS, 'publish'],
    peopleOnly: ['delete', 'publish'],
  },
  {
    resource: 'cms-categories',
    label: { ar: 'تصنيفات المقالات', en: 'Post categories' },
    actions: CRUD_ACTIONS,
  },
  {
    resource: 'cms-media',
    label: { ar: 'مكتبة الوسائط', en: 'Media library' },
    actions: CRUD_ACTIONS,
    peopleOnly: ['delete'],
  },
  {
    resource: 'cms-menus',
    label: { ar: 'قوائم الموقع', en: 'Site menus' },
    actions: ['view', 'update'],
    peopleOnly: ['update'],
  },
  {
    resource: 'cms-settings',
    label: { ar: 'إعدادات الموقع', en: 'Site settings' },
    actions: ['view', 'update'],
    peopleOnly: ['update'],
  },
  {
    resource: 'cms-redirects',
    label: { ar: 'تحويلات العناوين', en: 'Redirects' },
    actions: CRUD_ACTIONS,
    peopleOnly: ['create', 'update', 'delete'],
  },
  {
    resource: 'cms-messages',
    label: { ar: 'رسائل التواصل', en: 'Contact messages' },
    actions: ['view', 'update', 'delete'],
    peopleOnly: ['delete'],
  },
  // rawasi:catalog — `pnpm rawasi make:module` adds resources above this line
];

export const PERMISSION_KEYS: readonly string[] = catalogKeys(PERMISSION_CATALOG);
export const PEOPLE_ONLY: readonly string[] = peopleOnlyKeys(PERMISSION_CATALOG);

export const PERMISSIONS = {
  users: {
    view: 'users:view',
    create: 'users:create',
    update: 'users:update',
    delete: 'users:delete',
  },
  roles: {
    view: 'roles:view',
    create: 'roles:create',
    update: 'roles:update',
    delete: 'roles:delete',
  },
  subscriptions: {
    view: 'subscriptions:view',
    update: 'subscriptions:update',
    manage: 'subscriptions:manage',
  },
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
  cmsSettings: { view: 'cms-settings:view', update: 'cms-settings:update' },
  cmsRedirects: {
    view: 'cms-redirects:view',
    create: 'cms-redirects:create',
    update: 'cms-redirects:update',
    delete: 'cms-redirects:delete',
  },
  cmsMessages: {
    view: 'cms-messages:view',
    update: 'cms-messages:update',
    delete: 'cms-messages:delete',
  },
  // rawasi:permissions — `pnpm rawasi make:module` adds keys above this line
} as const;
