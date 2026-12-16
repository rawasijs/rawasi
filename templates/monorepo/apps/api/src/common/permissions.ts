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
  // rawasi:permissions — `pnpm rawasi make:module` adds keys above this line
} as const;
