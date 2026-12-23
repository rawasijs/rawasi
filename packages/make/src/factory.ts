import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  DEMO_INDEX,
  demoCall,
  demoFile,
  demoPath,
  modelNamed,
  namesOf,
  readTable,
  withDemo,
} from './demo';
import { parseEnums, parseModels, type Model } from './schema';
import { MakeError, requireAccounts, writeAll } from './write';

export interface MakeFactoryOptions {
  /** The API's folder (the one with prisma/schema.prisma). */
  root: string;
  /** A table the project has, or its model: `lease_items`, `LeaseItem`. */
  table: string;
}

export interface MadeFactory {
  /** The files written or changed, relative to `root`. */
  written: string[];
  /** The function a test makes its records with: `leaseItemFactory`. */
  factory: string;
  /** Columns left empty: they may be, and nothing in their names says what they hold. */
  left: string[];
  /** Tables whose records its own must point at, and that `pnpm db:demo` makes none of. */
  needs: string[];
}

/** What to tell whoever made one: what it left empty, and what its records wait for. */
export function factoryNotes({ left, needs }: MadeFactory): string[] {
  return [
    ...(left.length > 0
      ? [`Left empty, nothing in their names says what they hold: ${left.join(', ')}`]
      : []),
    ...needs.map(
      (table) =>
        `Its records point at ${table}, which pnpm db:demo adds none of: pnpm rawasi make:factory ${table}`,
    ),
  ];
}

/** What `pnpm db:seed` and the starter's own made-up data have, whatever the project. */
const FILLED = [
  ...['cities', 'countries', 'governorates', 'regions'],
  ...['memberships', 'organizations', 'users'],
];

/** Whether the records of a model point at another's; `always`: whether they must. */
const pointsAt = (from: Model, to: Model, always = false) =>
  from.fields.some(
    (f) => f.type === to.name && f.attrs.includes('fields:') && !(always && f.optional),
  );

/** The models found from one, step after step: its parents and theirs, or its children. */
function reached(model: Model, next: (from: Model) => readonly Model[]): ReadonlySet<Model> {
  const found = new Set<Model>();
  const look = (from: Model) => {
    for (const m of next(from))
      if (m !== model && !found.has(m)) {
        found.add(m);
        look(m);
      }
  };
  look(model);
  return found;
}

/** What `makeFactory` writes, with everything checked and nothing written yet. */
function prepare({ root, table }: MakeFactoryOptions) {
  const read = (file: string) => readFileSync(join(root, file), 'utf8');
  if (!existsSync(join(root, 'prisma/schema.prisma')))
    throw new MakeError(
      'prisma/schema.prisma not found: run this in a project made by create-rawasi',
    );
  requireAccounts(root);
  if (!existsSync(join(root, DEMO_INDEX)))
    throw new MakeError(
      `${DEMO_INDEX} not found: copy the prisma/demo folder and the db:demo script from a new project first (npm create rawasi)`,
    );
  const schema = read('prisma/schema.prisma');
  const models = parseModels(schema);
  const model = modelNamed(models, table);
  const n = namesOf(model);
  const file = demoPath(n);
  if (existsSync(join(root, file)))
    throw new MakeError(`${file} already exists: change it there, or delete it to write it again`);
  const organizations = models.some((m) => m.name === 'Organization');
  const places = existsSync(join(root, 'prisma/demo/places.ts'));
  const made = demoFile(readTable(models, parseEnums(schema), model, organizations), {
    places,
    strict: true,
  });
  const index = read(DEMO_INDEX);
  const parentsOf = (of: Model) => models.filter((m) => m !== of && pointsAt(of, m, true));
  // A table's records are made before those that point at them, but for those they need themselves.
  const needed = reached(model, parentsOf);
  const pointing = reached(model, (to) => models.filter((m) => pointsAt(m, to)));
  const children = [...pointing].filter((m) => !needed.has(m)).map(namesOf);
  return {
    files: { [file]: made.file, [DEMO_INDEX]: withDemo(index, n, children) },
    factory: `${n.modelCamel}Factory`,
    left: made.left,
    needs: parentsOf(model)
      .filter((m) => !(FILLED.includes(m.table) || index.includes(demoCall(namesOf(m)))))
      .map((m) => m.table),
  };
}

/** Why a table cannot have one made, before asking for more; undefined when it can. */
export function tableProblem(root: string, table: string): string | undefined {
  try {
    prepare({ root, table });
    return undefined;
  } catch (e) {
    if (e instanceof MakeError) return e.message;
    throw e;
  }
}

/**
 * Writes how the made-up records of a table the project has already look: the file `make:module`
 * writes with a module, `prisma/demo/modules/<table>.ts`, read from the schema. `pnpm db:demo` adds
 * some where there are none, and the project's tests make theirs with it. Refuses to overwrite one,
 * and leaves everything as it was when the table has a column it cannot fill.
 */
export async function makeFactory(o: MakeFactoryOptions): Promise<MadeFactory> {
  const { files, ...made } = prepare(o);
  await writeAll(o.root, files);
  return { written: Object.keys(files), ...made };
}
