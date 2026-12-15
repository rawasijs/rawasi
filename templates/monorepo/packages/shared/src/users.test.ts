import { describe, expect, it } from 'vitest';
import { activeTone } from './status';
import { toUserStatus, userStatusQuery } from './users';

describe('the people list’s views', () => {
  it('asks the API for each status', () => {
    expect(userStatusQuery('all')).toEqual({});
    expect(userStatusQuery('active')).toEqual({ isActive: true });
    expect(userStatusQuery('inactive')).toEqual({ isActive: false });
  });

  it('reads a view from the URL, falling back to all', () => {
    expect(toUserStatus('inactive')).toBe('inactive');
    expect(toUserStatus('nonsense')).toBe('all');
    expect(toUserStatus(null)).toBe('all');
  });

  it('tints a stopped person differently from an active one', () => {
    expect(activeTone(true)).toBe('brand');
    expect(activeTone(false)).toBe('stone');
  });
});
