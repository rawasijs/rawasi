import { describe, expect, it } from 'vitest';
import {
  actionOf,
  give,
  groupState,
  heldKeys,
  onRole,
  setOwn,
  take,
  withView,
} from './permissions';

const users = {
  resource: 'users',
  label: { ar: 'المستخدمون', en: 'Users' },
  section: { key: 'team', label: { ar: 'الفريق', en: 'Team' } },
  keys: ['users:view', 'users:create', 'users:update', 'users:delete'],
};

describe('the role editor’s permissions', () => {
  it('names a key by its action', () => {
    expect(actionOf('users:view')).toBe('view');
    expect(actionOf('ai-tasks:use')).toBe('use');
  });

  it('adds and takes keys, keeping the list sorted', () => {
    expect(give(['users:view'], ['roles:view', 'users:view'])).toEqual([
      'roles:view',
      'users:view',
    ]);
    expect(take(['roles:view', 'users:view'], ['users:view'])).toEqual(['roles:view']);
  });

  it('says how much of a resource is held', () => {
    expect(groupState([], users)).toBe('none');
    expect(groupState(['users:view'], users)).toBe('some');
    expect(groupState(users.keys, users)).toBe('all');
  });

  it('whoever changes a thing sees it: adding brings `view`, taking `view` takes the rest', () => {
    expect(withView(['users:update'], users, true)).toEqual(['users:view', 'users:update']);
    expect(withView(['users:update'], users, false)).toEqual(['users:update']);
    expect(withView(['users:view'], users, false)).toEqual(users.keys);
    const files = { ...users, resource: 'files', keys: ['files:import'] };
    expect(withView(['files:import'], files, true)).toEqual(['files:import']);
  });
});

describe('one person’s own permissions', () => {
  const role = ['faqs:update', 'faqs:view'];
  const none = { granted: [], denied: [] };

  it('keeps only what differs from their role', () => {
    const given = setOwn(none, role, ['cities:view', 'faqs:view'], true);
    expect(given).toEqual({ granted: ['cities:view'], denied: [] });
    const taken = setOwn(given, role, ['cities:view', 'faqs:update'], false);
    expect(taken).toEqual({ granted: [], denied: ['faqs:update'] });
    expect(heldKeys(taken, role)).toEqual(['faqs:view']);
    expect(setOwn(taken, role, ['faqs:update'], true)).toEqual(none);
  });

  it('drops what another role gives or lacks anyway', () => {
    const own = { granted: ['cities:view'], denied: ['faqs:update'] };
    expect(onRole(own, ['cities:view'])).toEqual(none);
    expect(onRole(own, role)).toEqual(own);
  });
});
