/** One setting, declared once: its key, default, where it can be set, and how a value is checked. */
export interface SettingDefinition<T> {
  key: string;
  default: T;
  /** `platform`: one value for the installation. `scoped`: a tenant/merchant may override it. */
  scope: 'platform' | 'scoped';
  /** Checks and converts a value; throws with a message a person can read. */
  parse: (raw: unknown) => T;
  /** Sealed at rest, never returned by `publicValues`, never logged. */
  secret?: boolean;
  /** Safe for the frontend to read (branding, enabled features). */
  public?: boolean;
  description?: string;
}

export function defineSetting<T>(def: SettingDefinition<T>): SettingDefinition<T> {
  if (!/^[a-z][a-z0-9]*(\.[a-z][a-zA-Z0-9]*)+$/.test(def.key)) {
    throw new Error(`Setting keys are dotted lowercase, e.g. "ai.monthlyTokenBudget": ${def.key}`);
  }
  if (def.secret && def.public) throw new Error(`A secret setting cannot be public: ${def.key}`);
  def.parse(def.default);
  return def;
}

/** A feature flag is a boolean setting under `features.`. */
export function defineFlag(
  name: string,
  defaultOn = false,
  options: { scope?: 'platform' | 'scoped'; public?: boolean } = {},
) {
  return defineSetting<boolean>({
    key: `features.${name}`,
    default: defaultOn,
    scope: options.scope ?? 'scoped',
    public: options.public ?? true,
    parse: (raw) => {
      if (typeof raw !== 'boolean') throw new Error('must be true or false');
      return raw;
    },
  });
}

/** Ready-made parsers. */
export const parsers = {
  string:
    (opts: { min?: number; max?: number } = {}) =>
    (raw: unknown): string => {
      if (typeof raw !== 'string') throw new Error('must be text');
      const v = raw.trim();
      if (v.length < (opts.min ?? 0) || v.length > (opts.max ?? 1000))
        throw new Error(`must be ${opts.min ?? 0}–${opts.max ?? 1000} characters`);
      return v;
    },
  int:
    (opts: { min?: number; max?: number } = {}) =>
    (raw: unknown): number => {
      if (typeof raw !== 'number' || !Number.isInteger(raw))
        throw new Error('must be a whole number');
      if (raw < (opts.min ?? -Infinity) || raw > (opts.max ?? Infinity))
        throw new Error(`must be between ${opts.min} and ${opts.max}`);
      return raw;
    },
  boolean:
    () =>
    (raw: unknown): boolean => {
      if (typeof raw !== 'boolean') throw new Error('must be true or false');
      return raw;
    },
  oneOf:
    <const V extends string>(values: readonly V[]) =>
    (raw: unknown): V => {
      if (typeof raw !== 'string' || !(values as readonly string[]).includes(raw))
        throw new Error(`must be one of: ${values.join(', ')}`);
      return raw as V;
    },
  nullable:
    <T>(inner: (raw: unknown) => T) =>
    (raw: unknown): T | null =>
      raw === null ? null : inner(raw),
};

/** The project's `settings` table: one JSON value per key per scope (`null` = platform). */
export interface SettingsStore {
  get(key: string, scopeId: string | null): Promise<string | null>;
  set(key: string, scopeId: string | null, json: string, updatedBy: string | null): Promise<void>;
  remove(key: string, scopeId: string | null): Promise<void>;
}

/** Encrypts secret values; `SecretBox` from @rawasi/server fits. */
export interface Sealer {
  seal(plaintext: string, context?: string): string;
  open(sealed: string, context?: string): string;
}

/** Any cache with getOrSet/del (a namespace from @rawasi/cache fits). */
export interface SettingsCache {
  getOrSet<T>(key: string, load: () => Promise<T>): Promise<T>;
  del(key: string): Promise<void>;
}

export class InvalidSettingError extends Error {
  constructor(
    readonly key: string,
    readonly reason: string,
  ) {
    super(`${key}: ${reason}`);
    this.name = 'InvalidSettingError';
  }
}

const NONE = '__none__';

export class Settings {
  private readonly byKey: ReadonlyMap<string, SettingDefinition<unknown>>;

  constructor(
    private readonly options: {
      definitions: readonly SettingDefinition<unknown>[];
      store: SettingsStore;
      sealer?: Sealer;
      cache?: SettingsCache;
    },
  ) {
    this.byKey = new Map(options.definitions.map((d) => [d.key, d]));
    if (options.definitions.some((d) => d.secret) && !options.sealer) {
      throw new Error('Secret settings need a sealer');
    }
  }

  private async raw(def: SettingDefinition<unknown>, scopeId: string | null): Promise<unknown> {
    const load = async () => {
      const json = await this.options.store.get(def.key, scopeId);
      return json === null ? NONE : json;
    };
    const cacheKey = `${def.key}:${scopeId ?? '-'}`;
    const stored = this.options.cache
      ? await this.options.cache.getOrSet(cacheKey, load)
      : await load();
    if (stored === NONE) return undefined;
    const value = JSON.parse(stored) as unknown;
    return def.secret && typeof value === 'string'
      ? this.options.sealer!.open(value, def.key)
      : value;
  }

  /** The value for a scope: its own, else the platform's, else the default. A stored value that no longer parses falls back too. */
  async get<T>(def: SettingDefinition<T>, scopeId: string | null = null): Promise<T> {
    const d = def as SettingDefinition<unknown>;
    const scopes = def.scope === 'scoped' && scopeId ? [scopeId, null] : [null];
    for (const s of scopes) {
      const v = await this.raw(d, s);
      if (v === undefined) continue;
      try {
        return def.parse(v);
      } catch {
        continue;
      }
    }
    return def.default;
  }

  isEnabled(flag: SettingDefinition<boolean>, scopeId: string | null = null): Promise<boolean> {
    return this.get(flag, scopeId);
  }

  async set<T>(
    def: SettingDefinition<T>,
    value: unknown,
    options: { scopeId?: string | null; updatedBy?: string | null } = {},
  ): Promise<T> {
    const scopeId = options.scopeId ?? null;
    if (scopeId && def.scope === 'platform')
      throw new InvalidSettingError(def.key, 'can only be set for the whole platform');
    let parsed: T;
    try {
      parsed = def.parse(value);
    } catch (e) {
      throw new InvalidSettingError(def.key, e instanceof Error ? e.message : 'invalid');
    }
    const stored = def.secret
      ? this.options.sealer!.seal(
          typeof parsed === 'string' ? parsed : JSON.stringify(parsed),
          def.key,
        )
      : parsed;
    await this.options.store.set(
      def.key,
      scopeId,
      JSON.stringify(stored),
      options.updatedBy ?? null,
    );
    await this.options.cache?.del(`${def.key}:${scopeId ?? '-'}`);
    return parsed;
  }

  /** Back to the inherited value. */
  async reset(def: SettingDefinition<unknown>, scopeId: string | null = null): Promise<void> {
    await this.options.store.remove(def.key, scopeId);
    await this.options.cache?.del(`${def.key}:${scopeId ?? '-'}`);
  }

  /** Every public setting's value, for the frontend's bootstrap call. */
  async publicValues(scopeId: string | null = null): Promise<Record<string, unknown>> {
    const out: Record<string, unknown> = {};
    for (const def of this.byKey.values()) {
      if (def.public && !def.secret) out[def.key] = await this.get(def, scopeId);
    }
    return out;
  }

  /** Whether a secret has a value, without revealing it (for a settings screen). */
  async isSet(def: SettingDefinition<unknown>, scopeId: string | null = null): Promise<boolean> {
    return (await this.raw(def, scopeId)) !== undefined;
  }
}
