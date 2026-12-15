import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';

export interface Mapping {
  /** Path in the kit, a folder (ending in `/`) or a file. */
  from: string;
  /** Where it goes in the project. */
  to: string;
}

export interface SyncConfig {
  /** Folder of the kit in the kits repository: `monorepo`, `react`, `react-native-expo`. */
  kit: string;
  /** Placeholder values: `{ "NPM_SCOPE": "acme" }` replaces `<NPM_SCOPE>`. */
  values: Record<string, string>;
  /** Overrides the kit's default mappings. */
  map?: Mapping[];
  /** Project paths the project owns and the sync must not touch. */
  skip?: string[];
}

/** Where the monorepo kit's files live in a project. */
export const DEFAULT_MAPS: Readonly<Record<string, Mapping[]>> = {
  monorepo: [
    { from: 'rules/', to: 'docs/rules/' },
    { from: 'skills/', to: '.claude/skills/' },
    { from: 'templates/', to: 'docs/templates/' },
    { from: 'ARCHITECTURE.md', to: 'docs/ARCHITECTURE.md' },
    { from: 'apps/api/rules/', to: 'apps/api/docs/rules/' },
    { from: 'apps/api/docs/', to: 'apps/api/docs/' },
    { from: 'apps/admin/rules/', to: 'apps/admin/docs/rules/' },
    { from: 'apps/admin/DESIGN_SYSTEM.md', to: 'apps/admin/docs/DESIGN_SYSTEM.md' },
    { from: 'apps/web/rules/', to: 'apps/web/docs/rules/' },
  ],
};

/** A file the project marks as its own: the sync leaves it alone. */
export const LOCAL_MARKER = 'rules-sync: local';

export type Action = 'create' | 'update' | 'same' | 'skipped';

export interface PlannedFile {
  /** Project-relative path. */
  target: string;
  source: string;
  action: Action;
  content: string;
  /** Placeholders left unfilled (no value in the config). Templates keep theirs on purpose. */
  unfilled: string[];
}

const PLACEHOLDER = /<([A-Z][A-Z0-9_]{2,})>/g;

export function fillPlaceholders(
  text: string,
  values: Record<string, string>,
): { text: string; unfilled: string[] } {
  const unfilled = new Set<string>();
  const out = text.replace(PLACEHOLDER, (whole, name: string) => {
    if (name in values) return values[name]!;
    unfilled.add(name);
    return whole;
  });
  return { text: out, unfilled: [...unfilled].sort() };
}

async function listFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  const out: string[] = [];
  for (const e of entries) {
    const full = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await listFiles(full)));
    else if (e.isFile()) out.push(full);
  }
  return out.sort();
}

const readOrNull = (path: string) => readFile(path, 'utf8').catch(() => null);

/** What a sync would do, without writing anything. */
export async function planSync(
  kitsRoot: string,
  projectRoot: string,
  config: SyncConfig,
): Promise<PlannedFile[]> {
  const kitRoot = join(kitsRoot, config.kit);
  const maps = config.map ?? DEFAULT_MAPS[config.kit];
  if (!maps) throw new Error(`No default mapping for kit "${config.kit}"; add "map" to the config`);
  const skip = new Set(config.skip ?? []);
  const planned = new Map<string, PlannedFile>();

  for (const m of maps) {
    const sources = m.from.endsWith('/')
      ? await listFiles(join(kitRoot, m.from))
      : [join(kitRoot, m.from)];
    for (const source of sources) {
      const rel = m.from.endsWith('/') ? relative(join(kitRoot, m.from), source) : '';
      const target = m.from.endsWith('/') ? join(m.to, rel) : m.to;
      if (planned.has(target)) continue;
      const raw = await readOrNull(source);
      if (raw === null) continue;
      const isTemplate = source.endsWith('.template');
      const { text, unfilled } = fillPlaceholders(raw, config.values);
      const current = await readOrNull(join(projectRoot, target));
      let action: Action;
      if (skip.has(target) || (current !== null && current.includes(LOCAL_MARKER)))
        action = 'skipped';
      else if (current === null) action = 'create';
      else action = current === text ? 'same' : 'update';
      planned.set(target, {
        target,
        source: relative(kitsRoot, source),
        action,
        content: text,
        unfilled: isTemplate ? [] : unfilled,
      });
    }
  }
  return [...planned.values()];
}

/** Writes the files the plan creates or updates. */
export async function applyPlan(
  projectRoot: string,
  plan: readonly PlannedFile[],
): Promise<number> {
  let written = 0;
  for (const f of plan) {
    if (f.action !== 'create' && f.action !== 'update') continue;
    const full = join(projectRoot, f.target);
    await mkdir(dirname(full), { recursive: true });
    await writeFile(full, f.content);
    written++;
  }
  return written;
}

export async function readConfig(
  projectRoot: string,
  file = '.rules-sync.json',
): Promise<SyncConfig> {
  const raw = await readOrNull(join(projectRoot, file));
  if (raw === null) throw new Error(`No ${file} in ${projectRoot}`);
  const config = JSON.parse(raw) as SyncConfig;
  if (!config.kit || typeof config.values !== 'object')
    throw new Error(`${file} needs "kit" and "values"`);
  return config;
}
