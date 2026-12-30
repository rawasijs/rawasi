import { describe, expect, it } from 'vitest';
import { levelOf, offeredLevels, permissionsOf } from './access';

const group = (resource: string, section: string, ...actions: string[]) => ({
  resource,
  label: { ar: resource, en: resource },
  section: { key: section, label: { ar: section, en: section } },
  keys: actions.map((a) => `${resource}:${a}`),
});
const groups = [
  group('teams', 'app', 'view', 'create', 'update', 'delete'),
  group('invoices', 'app', 'view', 'issue'),
  group('cms-messages', 'content', 'view', 'update'),
  group('users', 'team', 'view'),
];

describe('how far a program may go', () => {
  it('reads the records of the work, never customers’ messages or the team', () => {
    expect(permissionsOf('read', groups)).toEqual(['invoices:view', 'teams:view']);
  });
  it('writes, and neither deletes nor does what is final', () => {
    expect(permissionsOf('write', groups)).toEqual([
      'invoices:view',
      'teams:create',
      'teams:update',
      'teams:view',
    ]);
  });
  it('knows a level by its permissions, in any order', () => {
    const all = permissionsOf('all', groups);
    expect(all).toContain('users:view');
    expect(levelOf([...all].reverse(), groups)).toBe('all');
    expect(levelOf(['teams:view'], groups)).toBe('custom');
    expect(levelOf([], [])).toBe('custom');
  });
  it('offers no level under two names', () => {
    expect(offeredLevels(groups)).toEqual(['read', 'write', 'all', 'custom']);
    expect(offeredLevels([group('teams', 'app', 'view')])).toEqual(['read', 'custom']);
    expect(offeredLevels([group('users', 'team', 'view')])).toEqual(['all', 'custom']);
  });
});
