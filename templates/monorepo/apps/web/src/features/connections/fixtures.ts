import type { Connection, PermissionGroup } from '@starter/api-types';

/** What the tests' person may give a program: the teams, all of it. */
export const GROUPS: PermissionGroup[] = [
  {
    resource: 'teams',
    label: { ar: 'الفرق', en: 'Teams' },
    section: { key: 'app', label: { ar: 'العمل', en: 'Work' } },
    keys: ['teams:view', 'teams:create', 'teams:update', 'teams:delete'],
  },
];
export const INFO = {
  url: 'https://app.acme.sa/api/v1/mcp',
  name: 'app-acme-sa',
  grantable: GROUPS,
};

export const claude: Connection = {
  id: 'c1',
  name: 'Claude',
  kind: 'oauth',
  hint: null,
  permissions: ['teams:view'],
  person: { id: 'u1', name: 'سارة' },
  isMine: true,
  isStopped: false,
  createdAt: '2026-12-18T09:00:00Z',
  lastUsedAt: null,
  expiresAt: null,
};

export const pageOf = <T>(data: T[]) => ({
  data,
  meta: { total: data.length, page: 1, limit: 20, totalPages: 1 },
});
export const EVERYTHING = ['view', 'create', 'update', 'delete'].map((a) => `connections:${a}`);
