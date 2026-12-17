import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

/**
 * The starter's features a project may leave out. Each brings its API module and tables, its
 * screens and words in the apps, its settings and what only it uses.
 */
export type FeatureName = 'billing' | 'cms';
export const FEATURE_NAMES: readonly FeatureName[] = ['billing', 'cms'];

export interface Feature {
  /** Folders and files only it has; one ending in `*` is every entry of its folder starting so. */
  paths: readonly string[];
  /** Dependencies only it needs, by manifest (as the starter names them). */
  dependencies: Readonly<Record<string, readonly string[]>>;
  /** The API's routes it serves: the paths of openapi.json starting so. */
  routes: readonly string[];
}

export const FEATURES: Readonly<Record<FeatureName, Feature>> = {
  // Plans and subscriptions per organization, paid on the gateway's page, renewed every morning.
  billing: {
    paths: [
      'apps/api/src/modules/billing',
      'apps/api/src/payments',
      'apps/api/test/e2e/subscriptions.e2e-spec.ts',
      'apps/api/prisma/migrations/*_subscription',
      'apps/web/src/features/subscription',
      'apps/mobile/src/app/account/subscription.tsx',
      'apps/mobile/src/hooks/useSubscriptionData.ts',
      'apps/mobile/src/hooks/useSubscriptionData.test.tsx',
      'packages/shared/src/subscriptions.ts',
      'packages/shared/src/subscriptions.test.ts',
    ],
    dependencies: {
      'apps/api/package.json': [
        '@rawasi/nest-subscriptions',
        '@rawasi/payments',
        '@rawasi/subscriptions',
      ],
    },
    routes: ['/api/v1/subscriptions'],
  },
  // The site's content: pages, posts, media, menus and messages, edited in the web app and shown
  // by the public site.
  cms: {
    paths: [
      'apps/api/src/modules/cms',
      'apps/api/test/e2e/cms-*',
      'apps/api/prisma/migrations/*_cms_',
      'apps/web/src/features/cms',
      'apps/web/e2e/cms.spec.ts',
      'packages/shared/src/cms.ts',
      'packages/shared/src/site.ts',
      'packages/shared/src/site.test.ts',
      'packages/strings/src/site.ts',
    ],
    dependencies: {
      'apps/api/package.json': [
        '@rawasi/cms',
        '@rawasi/storage',
        '@aws-sdk/client-s3',
        '@aws-sdk/s3-request-presigner',
      ],
      'apps/web/package.json': ['@rawasi/cms'],
    },
    routes: ['/api/v1/cms', '/api/v1/site'],
  },
};

const START = /rawasi:feature ([a-z][a-z-]*)/;
const END = /rawasi:end ([a-z][a-z-]*)/;

export class FeatureMarkerError extends Error {}

/**
 * A file's text with its feature blocks settled: between `rawasi:feature <name>` and
 * `rawasi:end <name>` (in any comment), the lines stay when `<name>` is kept and go when it is
 * left out; the two marker lines go either way. Blank lines left doubled by a removal become one.
 * `undefined` when the text has no marker.
 */
export function settleFeatures(
  text: string,
  kept: (name: string) => boolean,
  file = 'the file',
): string | undefined {
  if (!START.test(text)) {
    if (END.test(text)) throw new FeatureMarkerError(`${file}: rawasi:end without its start`);
    return undefined;
  }
  const out: string[] = [];
  let open: { name: string; keep: boolean; line: number } | undefined;
  const lines = text.split('\n');
  lines.forEach((line, i) => {
    const start = START.exec(line)?.[1];
    const end = END.exec(line)?.[1];
    if (start) {
      if (open)
        throw new FeatureMarkerError(
          `${file}:${i + 1}: rawasi:feature ${start} inside ${open.name} (line ${open.line})`,
        );
      open = { name: start, keep: kept(start), line: i + 1 };
      return;
    }
    if (end) {
      if (!open || open.name !== end)
        throw new FeatureMarkerError(`${file}:${i + 1}: rawasi:end ${end} without its start`);
      open = undefined;
      return;
    }
    if (!open || open.keep) out.push(line);
  });
  if (open)
    throw new FeatureMarkerError(`${file}:${open.line}: rawasi:feature ${open.name} never ends`);
  const settled: string[] = [];
  for (const line of out) {
    const blank = line.trim() === '';
    if (blank && settled.length > 0 && settled[settled.length - 1]!.trim() === '') continue;
    settled.push(line);
  }
  // One newline at the end, as the file had.
  while (
    settled.length > 1 &&
    settled[settled.length - 1] === '' &&
    settled[settled.length - 2]!.trim() === ''
  )
    settled.pop();
  return settled.join('\n');
}

/** The entries `pattern` names under `root`: one path, or a folder's entries starting so. */
export function matchPaths(root: string, pattern: string): string[] {
  if (!pattern.includes('*')) return existsSync(join(root, pattern)) ? [pattern] : [];
  const dir = dirname(pattern);
  const [before, after] = basename(pattern).split('*') as [string, string];
  if (!existsSync(join(root, dir))) return [];
  return readdirSync(join(root, dir))
    .filter((e) => e.startsWith(before) && e.includes(after))
    .map((e) => join(dir, e));
}

/** Whether an OpenAPI path is one of the routes (a prefix, at a segment's end). */
const under = (path: string, routes: readonly string[]) =>
  routes.some((r) => path === r || path.startsWith(`${r}/`));

/** Every `#/components/schemas/<name>` reachable from `value`, through the schemas themselves. */
function schemasReachedFrom(value: unknown, schemas: Record<string, unknown>): Set<string> {
  const found = new Set<string>();
  const walk = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') {
      for (const [k, child] of Object.entries(v)) {
        const name =
          k === '$ref' && typeof child === 'string'
            ? /^#\/components\/schemas\/(.+)$/.exec(child)?.[1]
            : undefined;
        if (name !== undefined) {
          if (!found.has(name)) {
            found.add(name);
            walk(schemas[name]);
          }
        } else walk(child);
      }
    }
  };
  walk(value);
  return found;
}

export interface OpenApiDocument {
  paths: Record<string, Record<string, { operationId?: string } & Record<string, unknown>>>;
  components?: { schemas?: Record<string, unknown> } & Record<string, unknown>;
  [key: string]: unknown;
}

export interface OpenApiCut {
  document: OpenApiDocument;
  /** What went: the paths, their operations, and the schemas only they used. */
  paths: string[];
  operations: string[];
  schemas: string[];
}

/**
 * The API's document without the routes given: their paths, and the schemas nothing else uses
 * (a schema the rest still reaches stays, and so does one no route ever reached).
 */
export function cutOpenApi(document: OpenApiDocument, routes: readonly string[]): OpenApiCut {
  const schemas = document.components?.schemas ?? {};
  const gone = Object.keys(document.paths).filter((p) => under(p, routes));
  const kept = Object.fromEntries(
    Object.entries(document.paths).filter(([p]) => !under(p, routes)),
  );
  const reachedByGone = schemasReachedFrom(
    gone.map((p) => document.paths[p]),
    schemas,
  );
  // What stays reaches: the other routes, the other components, and every schema the cut routes
  // never reached (one no route uses stays, and so does what it points at).
  const reachedByKept = schemasReachedFrom(
    [
      kept,
      Object.fromEntries(
        Object.entries(document.components ?? {}).filter(([k]) => k !== 'schemas'),
      ),
      Object.keys(schemas)
        .filter((s) => !reachedByGone.has(s))
        .map((s) => ({ $ref: `#/components/schemas/${s}` })),
    ],
    schemas,
  );
  const goneSchemas = Object.keys(schemas).filter(
    (s) => reachedByGone.has(s) && !reachedByKept.has(s),
  );
  const operations = gone.flatMap((p) =>
    Object.values(document.paths[p]!)
      .map((op) => op.operationId)
      .filter((id): id is string => typeof id === 'string'),
  );
  return {
    document: {
      ...document,
      paths: kept,
      ...(document.components
        ? {
            components: {
              ...document.components,
              schemas: Object.fromEntries(
                Object.entries(schemas).filter(([s]) => !goneSchemas.includes(s)),
              ),
            },
          }
        : {}),
    },
    paths: gone,
    operations,
    schemas: goneSchemas,
  };
}

/**
 * The entries of a block at `indent` spaces (its lines from `from` to `to`, exclusive), with the
 * comment lines just before each: `{ key, start, end }` (end exclusive).
 */
function entriesOf(lines: string[], from: number, to: number, indent: number) {
  const pad = ' '.repeat(indent);
  const entries: { key: string; start: number; end: number }[] = [];
  let commentStart: number | undefined;
  for (let i = from; i < to; i++) {
    const line = lines[i]!;
    if (!line.startsWith(pad) || line[indent] === ' ') continue;
    const rest = line.slice(indent);
    if (rest.startsWith('/**')) {
      commentStart ??= i;
      continue;
    }
    const key = /^("[^"]+"|[A-Za-z_$][\w$]*)\??:/.exec(rest)?.[1];
    if (!key) continue;
    let end = i + 1;
    if (rest.endsWith('{')) {
      while (end < to && lines[end] !== `${pad}};`) end++;
      end++;
    }
    entries.push({ key: key.replace(/^"|"$/g, ''), start: commentStart ?? i, end });
    commentStart = undefined;
    i = end - 1;
  }
  return entries;
}

/** The line where `opening` is (from `from`), and the line closing it at the same indent. */
function blockOf(lines: string[], opening: string, closing: string, from = 0) {
  const start = lines.indexOf(opening, from);
  if (start < 0) return undefined;
  const end = lines.indexOf(closing, start + 1);
  return end < 0 ? undefined : { start, end };
}

/**
 * openapi-typescript's types (packages/api-types/src/schema.d.ts) without what `cutOpenApi`
 * took out: the paths, the schemas and the operations, each with its comment. The result is the
 * file the generator writes for the cut document.
 */
export function cutTypes(text: string, cut: Pick<OpenApiCut, 'paths' | 'operations' | 'schemas'>) {
  const lines = text.split('\n');
  const drop = new Set<number>();
  const take = (
    block: { start: number; end: number } | undefined,
    indent: number,
    names: string[],
  ) => {
    if (!block) return;
    const wanted = new Set(names);
    for (const e of entriesOf(lines, block.start + 1, block.end, indent))
      if (wanted.has(e.key)) for (let i = e.start; i < e.end; i++) drop.add(i);
  };
  take(blockOf(lines, 'export interface paths {', '}'), 4, cut.paths);
  const components = blockOf(lines, 'export interface components {', '}');
  if (components)
    take(blockOf(lines, '    schemas: {', '    };', components.start), 8, cut.schemas);
  take(blockOf(lines, 'export interface operations {', '}'), 4, cut.operations);
  return lines.filter((_, i) => !drop.has(i)).join('\n');
}

/**
 * Leaves the features not chosen out of the project at `target`: their folders and files, their
 * dependencies, their blocks in every text file (the chosen ones keep theirs, without the marker
 * lines), and their routes in apps/api/openapi.json and the types made from it. `texts` lists the
 * project's text files. Runs on the starter's names (`_package.json`, before the renames).
 */
export function settleProject(
  target: string,
  features: readonly FeatureName[],
  texts: readonly string[],
) {
  const off = FEATURE_NAMES.filter((f) => !features.includes(f));
  for (const f of off)
    for (const pattern of FEATURES[f].paths)
      for (const path of matchPaths(target, pattern))
        rmSync(join(target, path), { recursive: true, force: true });

  for (const f of off)
    for (const [manifest, deps] of Object.entries(FEATURES[f].dependencies)) {
      const file = join(target, manifest);
      if (!existsSync(file)) continue;
      const pkg = JSON.parse(readFileSync(file, 'utf8')) as Record<string, Record<string, string>>;
      for (const field of ['dependencies', 'devDependencies'])
        for (const d of deps) delete pkg[field]?.[d];
      writeFileSync(file, JSON.stringify(pkg, null, 2) + '\n');
    }

  for (const file of texts) {
    if (!existsSync(file)) continue;
    const settled = settleFeatures(
      readFileSync(file, 'utf8'),
      (name) => {
        if (!(FEATURE_NAMES as readonly string[]).includes(name))
          throw new FeatureMarkerError(`${file}: rawasi:feature ${name} is not a feature`);
        return features.includes(name as FeatureName);
      },
      file,
    );
    if (settled !== undefined) writeFileSync(file, settled);
  }

  const routes = off.flatMap((f) => FEATURES[f].routes);
  const openapi = join(target, 'apps/api/openapi.json');
  if (routes.length === 0 || !existsSync(openapi)) return;
  const cut = cutOpenApi(JSON.parse(readFileSync(openapi, 'utf8')) as OpenApiDocument, routes);
  writeFileSync(openapi, JSON.stringify(cut.document, null, 2) + '\n');
  const types = join(target, 'packages/api-types/src/schema.d.ts');
  if (existsSync(types)) writeFileSync(types, cutTypes(readFileSync(types, 'utf8'), cut));
}
