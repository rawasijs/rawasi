import { describe, expect, it } from 'vitest';
import { isPermissionKey } from '@rawasi/shared';
import {
  CATALOG_BY_SECTION,
  PEOPLE_ONLY,
  PERMISSION_CATALOG,
  PERMISSION_KEYS,
  PERMISSION_SECTIONS,
  PERMISSIONS,
  sectionOf,
} from './permissions';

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

  it('puts every resource in one section, and an unknown one among the app’s own', () => {
    expect([...CATALOG_BY_SECTION].sort(byName)).toEqual([...PERMISSION_CATALOG].sort(byName));
    const named = PERMISSION_SECTIONS.flatMap((s) => s.resources);
    expect(named.filter((r) => !PERMISSION_CATALOG.some((c) => c.resource === r))).toEqual([]);
    expect(new Set(named).size).toBe(named.length);
    expect(sectionOf('branches').key).toBe('app');
    expect(sectionOf('users').key).toBe('team');
  });
});

const byName = (a: { resource: string }, b: { resource: string }) =>
  a.resource.localeCompare(b.resource);
