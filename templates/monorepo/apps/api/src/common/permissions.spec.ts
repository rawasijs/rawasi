import { describe, expect, it } from 'vitest';
import { isPermissionKey } from '@rawasi/shared';
import { PEOPLE_ONLY, PERMISSION_CATALOG, PERMISSION_KEYS, PERMISSIONS } from './permissions';

describe('permission catalog', () => {
  it('holds valid, unique keys', () => {
    expect(PERMISSION_KEYS.every(isPermissionKey)).toBe(true);
    expect(new Set(PERMISSION_KEYS).size).toBe(PERMISSION_KEYS.length);
  });

  it('lists every key the code names', () => {
    const named = Object.values(PERMISSIONS).flatMap((r) => Object.values(r));
    expect(named.filter((k) => !PERMISSION_KEYS.includes(k))).toEqual([]);
  });

  it('keeps people-only keys inside the catalog', () => {
    expect(PEOPLE_ONLY.every((k) => PERMISSION_KEYS.includes(k))).toBe(true);
    expect(PERMISSION_CATALOG.every((r) => r.label.ar && r.label.en)).toBe(true);
  });
});
