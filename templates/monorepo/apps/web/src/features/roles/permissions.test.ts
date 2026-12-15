import { describe, expect, it } from 'vitest';
import { actionOf, groupState, setGroup, toggleKey } from './permissions';

const users = {
  resource: 'users',
  label: { ar: 'المستخدمون', en: 'Users' },
  keys: ['users:view', 'users:create', 'users:update', 'users:delete'],
};

describe('the role editor’s permissions', () => {
  it('names a key by its action', () => {
    expect(actionOf('users:view')).toBe('view');
    expect(actionOf('ai-tasks:use')).toBe('use');
  });

  it('ticks and clears one key, keeping the list sorted', () => {
    expect(toggleKey(['users:view'], 'roles:view')).toEqual(['roles:view', 'users:view']);
    expect(toggleKey(['roles:view', 'users:view'], 'users:view')).toEqual(['roles:view']);
  });

  it('says how much of a resource is held', () => {
    expect(groupState([], users)).toBe('none');
    expect(groupState(['users:view'], users)).toBe('some');
    expect(groupState(users.keys, users)).toBe('all');
  });

  it('ticks or clears a whole resource, leaving the others', () => {
    expect(setGroup(['roles:view'], users, true)).toEqual([
      'roles:view',
      'users:create',
      'users:delete',
      'users:update',
      'users:view',
    ]);
    expect(setGroup(['roles:view', 'users:view'], users, false)).toEqual(['roles:view']);
  });
});
