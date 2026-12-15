import { describe, expect, it, vi } from 'vitest';
import {
  defineFlag,
  defineSetting,
  InvalidSettingError,
  parsers,
  Settings,
  type Sealer,
  type SettingsCache,
  type SettingsStore,
} from '../settings';

class MemoryStore implements SettingsStore {
  rows = new Map<string, string>();
  k = (key: string, s: string | null) => `${key}|${s ?? ''}`;
  get(key: string, s: string | null) {
    return Promise.resolve(this.rows.get(this.k(key, s)) ?? null);
  }
  set(key: string, s: string | null, json: string) {
    this.rows.set(this.k(key, s), json);
    return Promise.resolve();
  }
  remove(key: string, s: string | null) {
    this.rows.delete(this.k(key, s));
    return Promise.resolve();
  }
}
const sealer: Sealer = {
  seal: (v, c) => `sealed(${c}):${v}`,
  open: (v, c) => v.replace(`sealed(${c}):`, ''),
};

const lowStock = defineSetting({
  key: 'inventory.lowStockLevel',
  default: 5,
  scope: 'scoped',
  parse: parsers.int({ min: 0, max: 10_000 }),
});
const brand = defineSetting({
  key: 'branding.name',
  default: 'App',
  scope: 'platform',
  public: true,
  parse: parsers.string({ min: 1, max: 60 }),
});
const aiKey = defineSetting({
  key: 'ai.apiKey',
  default: null as string | null,
  scope: 'platform',
  secret: true,
  parse: parsers.nullable(parsers.string({ min: 1 })),
});
const reports = defineFlag('reports', false);

const make = () => {
  const store = new MemoryStore();
  return {
    store,
    settings: new Settings({ definitions: [lowStock, brand, aiKey, reports], store, sealer }),
  };
};

describe('Settings', () => {
  it('falls back from scope to platform to default', async () => {
    const { settings } = make();
    expect(await settings.get(lowStock, 'm1')).toBe(5);
    await settings.set(lowStock, 10);
    expect(await settings.get(lowStock, 'm1')).toBe(10);
    await settings.set(lowStock, 3, { scopeId: 'm1' });
    expect(await settings.get(lowStock, 'm1')).toBe(3);
    expect(await settings.get(lowStock, 'm2')).toBe(10);
    await settings.reset(lowStock, 'm1');
    expect(await settings.get(lowStock, 'm1')).toBe(10);
  });
  it('refuses invalid values and platform settings per tenant', async () => {
    const { settings } = make();
    await expect(settings.set(lowStock, -1)).rejects.toBeInstanceOf(InvalidSettingError);
    await expect(settings.set(brand, 'X', { scopeId: 'm1' })).rejects.toThrow(/whole platform/);
  });
  it('seals secrets at rest and never makes them public', async () => {
    const { settings, store } = make();
    await settings.set(aiKey, 'sk-live');
    expect([...store.rows.values()][0]).toBe('"sealed(ai.apiKey):sk-live"');
    expect(await settings.get(aiKey)).toBe('sk-live');
    expect(await settings.isSet(aiKey)).toBe(true);
    expect(await settings.publicValues()).toEqual({
      'branding.name': 'App',
      'features.reports': false,
    });
  });
  it('turns feature flags on per tenant', async () => {
    const { settings } = make();
    await settings.set(reports, true, { scopeId: 'm1' });
    expect(await settings.isEnabled(reports, 'm1')).toBe(true);
    expect(await settings.isEnabled(reports, 'm2')).toBe(false);
  });
  it('uses the cache and clears it on write', async () => {
    const store = new MemoryStore();
    const cached = new Map<string, unknown>();
    class MapCache implements SettingsCache {
      async getOrSet<T>(k: string, load: () => Promise<T>): Promise<T> {
        if (!cached.has(k)) cached.set(k, await load());
        return cached.get(k) as T;
      }
      del = vi.fn((k: string) => Promise.resolve(void cached.delete(k)));
    }
    const cache = new MapCache();
    const settings = new Settings({ definitions: [lowStock], store, cache });
    await settings.get(lowStock);
    await settings.set(lowStock, 7);
    expect(cache.del).toHaveBeenCalledWith('inventory.lowStockLevel:-');
    expect(await settings.get(lowStock)).toBe(7);
  });
  it('checks definitions', () => {
    expect(() =>
      defineSetting({ key: 'Bad', default: 1, scope: 'platform', parse: parsers.int() }),
    ).toThrow(/dotted/);
    expect(() =>
      defineSetting({
        key: 'a.b',
        default: 'x',
        scope: 'platform',
        secret: true,
        public: true,
        parse: parsers.string(),
      }),
    ).toThrow(/public/);
    expect(() => new Settings({ definitions: [aiKey as never], store: new MemoryStore() })).toThrow(
      /sealer/,
    );
  });
});
