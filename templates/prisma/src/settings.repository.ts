import type { SettingsStore } from '@rawasi/settings';
import type { Db } from './db';

const scopeOf = (scopeId: string | null) => scopeId ?? '';

export class PrismaSettingsStore implements SettingsStore {
  constructor(private readonly db: Db) {}

  async get(key: string, scopeId: string | null): Promise<string | null> {
    const row = await this.db.setting.findUnique({
      where: { key_scope: { key, scope: scopeOf(scopeId) } },
    });
    return row?.value ?? null;
  }

  async set(
    key: string,
    scopeId: string | null,
    json: string,
    updatedBy: string | null,
  ): Promise<void> {
    const scope = scopeOf(scopeId);
    await this.db.setting.upsert({
      where: { key_scope: { key, scope } },
      create: { key, scope, value: json, updatedBy },
      update: { value: json, updatedBy },
    });
  }

  async remove(key: string, scopeId: string | null): Promise<void> {
    await this.db.setting.deleteMany({ where: { key, scope: scopeOf(scopeId) } });
  }
}
