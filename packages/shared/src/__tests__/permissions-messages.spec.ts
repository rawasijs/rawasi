import { describe, expect, it } from 'vitest';
import {
  catalogKeys,
  createCan,
  crudPermissions,
  isPermissionKey,
  organizationKeys,
  peopleOnlyKeys,
  permissionKey,
  platformKeys,
  type PermissionResource,
} from '../permissions';
import { COMMON_MESSAGES, errorMessage } from '../messages';
import { BASE_ERROR_CODES } from '../errors';

describe('permission keys', () => {
  it('accepts resource:action in lowercase kebab-case only', () => {
    expect(isPermissionKey('api-keys:create')).toBe(true);
    expect(isPermissionKey('Task.Create')).toBe(false);
    expect(isPermissionKey('tasks.view')).toBe(false);
    expect(isPermissionKey('site_content:read')).toBe(false);
  });
  it('refuses to build a bad key', () => {
    expect(() => permissionKey('Tasks', 'view')).toThrow();
  });
  it('builds CRUD keys with extra actions', () => {
    expect(crudPermissions('syncs', ['run'])).toEqual([
      'syncs:view',
      'syncs:create',
      'syncs:update',
      'syncs:delete',
      'syncs:run',
    ]);
  });
});

describe('catalog', () => {
  const catalog: PermissionResource[] = [
    { resource: 'tasks', label: { ar: 'المهام', en: 'Tasks' }, actions: ['view', 'update'] },
    {
      resource: 'approvals',
      label: { ar: 'الموافقات', en: 'Approvals' },
      actions: ['view', 'approve'],
      peopleOnly: ['approve'],
    },
  ];
  it('lists every key', () => {
    expect(catalogKeys(catalog)).toEqual([
      'tasks:view',
      'tasks:update',
      'approvals:view',
      'approvals:approve',
    ]);
  });
  it('fails on duplicates', () => {
    expect(() => catalogKeys([...catalog, catalog[0]!])).toThrow(/Duplicate/);
  });
  it('lists people-only keys', () => {
    expect(peopleOnlyKeys(catalog)).toEqual(['approvals:approve']);
  });
  it('splits the platform keys from the organization keys', () => {
    const withPlatform: PermissionResource[] = [
      ...catalog,
      {
        resource: 'billing',
        label: { ar: 'الاشتراك', en: 'Billing' },
        actions: ['view', 'manage'],
        platform: ['manage'],
      },
    ];
    expect(platformKeys(withPlatform)).toEqual(['billing:manage']);
    expect(organizationKeys(withPlatform)).toEqual([
      'tasks:view',
      'tasks:update',
      'approvals:view',
      'approvals:approve',
      'billing:view',
    ]);
    expect(platformKeys(catalog)).toEqual([]);
  });
  it('refuses a platform action the resource does not have', () => {
    expect(() => platformKeys([{ ...catalog[0]!, platform: ['manage'] }])).toThrow(
      /tasks: platform action "manage"/,
    );
  });
});

describe('createCan', () => {
  it('checks single, all and any', () => {
    const c = createCan(['tasks:view', 'tasks:update']);
    expect(c.can('tasks:view')).toBe(true);
    expect(c.canAll('tasks:view', 'tasks:delete')).toBe(false);
    expect(c.canAny('tasks:delete', 'tasks:update')).toBe(true);
  });
  it('lets an admin do everything', () => {
    expect(createCan([], true).can('anything:here')).toBe(true);
  });
});

describe('common messages', () => {
  const keysOf = (o: object, p = ''): string[] =>
    Object.entries(o).flatMap(([k, v]) =>
      typeof v === 'string' ? [`${p}${k}`] : keysOf(v as object, `${p}${k}.`),
    );
  it('has the same keys in Arabic and English', () => {
    expect(keysOf(COMMON_MESSAGES.ar)).toEqual(keysOf(COMMON_MESSAGES.en));
  });
  it('has a message for every base error code', () => {
    for (const code of Object.values(BASE_ERROR_CODES)) {
      expect(COMMON_MESSAGES.ar.errors).toHaveProperty(code);
    }
  });
  it('falls back to the server message for a project code', () => {
    expect(errorMessage('FORBIDDEN', 'ar')).toBe('ليست لديك صلاحية لهذا الإجراء.');
    expect(errorMessage('BOOKING_LOCKED', 'en', 'Booking is locked')).toBe('Booking is locked');
    expect(errorMessage('BOOKING_LOCKED', 'en')).toBe(COMMON_MESSAGES.en.errors.INTERNAL_ERROR);
  });
});
