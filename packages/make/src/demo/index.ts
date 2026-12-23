import type { Names } from '../names';
import { lines, type Part } from '../render';
import { insertBefore } from '../write';
import { nounOf, oneOfAKind } from './nouns';
import { listOf, type DemoRef, type DemoTable } from './table';
import { enumIn, isPlace, rowOf } from './values';

export { modelNamed, namesOf, readTable } from './table';

/** Where the starter fills a database with made-up data (`pnpm db:demo`), module by module. */
export const DEMO_INDEX = 'prisma/demo/index.ts';
export const DEMO_MARKERS = { imports: 'rawasi:demo-imports', parts: 'rawasi:demo-parts' } as const;
export const demoPath = (n: Names) => `prisma/demo/modules/${n.kebab}.ts`;

/** What `prisma/demo/index.ts` calls for a module. */
export const demoCall = (n: Names) => `await demo${n.pascal}(demo);`;

/**
 * `prisma/demo/index.ts` with a module's part: before those of `children`, whose records point at
 * its own, where they are there already.
 */
export function withDemo(index: string, n: Names, children: readonly Names[] = []): string {
  const imported = insertBefore(
    index,
    DEMO_MARKERS.imports,
    `import { demo${n.pascal} } from './modules/${n.kebab}';\n`,
    DEMO_INDEX,
  );
  const [first] = children
    .map(demoCall)
    .filter((call) => index.includes(call))
    .sort((a, b) => index.indexOf(a) - index.indexOf(b));
  return insertBefore(imported, first ?? DEMO_MARKERS.parts, `  ${demoCall(n)}\n`, DEMO_INDEX);
}

/** How many rows a table gets: more than one page of them. */
const ROWS = 25;

/** The records a ref is picked from: the variable that holds them, their model, and one's id. */
function pickedFrom({ field, model, modelCamel, table, scope, key = 'id' }: DemoRef) {
  const list = listOf(table, model);
  const [from, held] = scope === 'member' ? ['membership', 'userId'] : [modelCamel, key];
  return {
    list,
    from,
    held,
    one: `faker.pick(${list}).${held}`,
    /** The same for every organization. */
    shared: scope === 'none',
    needed: !field.optional,
  };
}

const once = (all: string[]) => [...new Set(all)];
/** The lines, one step in. */
const inside = (...l: Part[]) =>
  lines(...l)
    .trimEnd()
    .replace(/^(?=.)/gm, '  ');

/**
 * `prisma/demo/modules/<module>.ts`: how a table's made-up records look (a factory of @rawasi/seed,
 * for its tests too), and what `pnpm db:demo` adds of them where there are none. Each column is
 * given what its name and type say it holds. With `places` (the project has the seed's) a record's
 * city, region and address are of one place; its refs to other tables are given where the records
 * are made, since they are records of that database. With `strict`, what nothing tells of stays
 * empty where it can, and is told (`left`).
 */
export function demoFile(
  { names: n, columns, refs, scoped, dated: hasDate, unique, single = false, enums }: DemoTable,
  { places, strict = false }: { places: boolean; strict?: boolean },
): { file: string; left: string[] } {
  const placed = places ? refs.filter((ref) => isPlace(ref) && (ref.key ?? 'id') === 'id') : [];
  const { first, row, left } = rowOf(n, columns, placed, strict);
  const recipe = [...first, ...row].join('\n');
  const says = (word: string) => new RegExp(`\\b${word}\\b`).test(recipe);
  const lists = columns.flatMap((c) => enumIn(c) ?? []).filter(says);
  const helpers = ['businessInstant', 'businessToday', 'searchKey', 'vatOf'].filter(says);
  const words = ['englishOf', 'SAUDI_GOVERNORATES', 'SAUDI_REGIONS'].filter(says);
  const seeds = ['defineFactory', ...words];

  const factory = `${n.modelCamel}Factory`;
  const given = ['now', 'today', 'places'].filter(says);
  const takes = given.length
    ? `{ ${given.join(', ')} }: Pick<Demo, ${given.map((g) => `'${g}'`).join(' | ')}>`
    : '';
  const args = says('n') ? [says('faker') ? 'faker' : '_', 'n'] : ['faker'].filter(says);
  const made = `defineFactory('${n.kebab}', (${args.join(', ')}) => `;

  // One of its own records cannot be there yet.
  const others = refs.filter((ref) => !ref.self && !placed.includes(ref));
  const parents = others.map(pickedFrom);
  /** The lists a record cannot be made without one of. */
  const needed = parents.filter((p) => p.needed).map((p) => p.list);
  const pointed = others.map((ref) => {
    const { list, one } = pickedFrom(ref);
    if (!ref.field.optional) return `${ref.field.name}: ${one},`;
    return needed.includes(list)
      ? `${ref.field.name}: faker.maybe(() => ${one}),`
      : `${ref.field.name}: ${list}.length > 0 ? ${one} : null,`;
  });
  /** The parents' queries, one a list, and what to do when one the records need has none. */
  const queries = (shared: boolean, leave: string): Part[] => {
    // A table kept per organization has them all to go over already.
    const asked = parents.filter(
      (p) => p.shared === shared && !(scoped && p.list === 'organizations'),
    );
    const all = once(asked.map((p) => p.list));
    const where = shared ? '' : 'where: { organizationId }, ';
    const empty = all.filter((list) => needed.includes(list)).map((list) => `${list}.length === 0`);
    return [
      all.map((list) => {
        const of = asked.filter((p) => p.list === list);
        const select = once(of.map((p) => `${p.held}: true`)).join(', ');
        return `const ${list} = await prisma.${of[0]!.from}.findMany({ ${where}select: { ${select} }, take: 500 });`;
      }),
      empty.length > 0 && `if (${empty.join(' || ')}) ${leave};`,
    ];
  };

  // Nobody keeps two branches of one name.
  const key = columns.find((f) => f.type === 'string' && /^(name|nameAr|arabicName)$/.test(f.name));
  const few = key && !single ? oneOfAKind(nounOf(n)) : undefined;
  const count = single ? 1 : (few ?? ROWS);
  const dated = hasDate && !single;
  const laid = [
    scoped && 'organizationId,',
    pointed,
    // The newest first, as lists are read.
    dated && [
      '// One a day, up to today.',
      `createdAt: faker.instant(now, i - ${count}, i - ${count - 1}),`,
    ],
  ];
  const many = `${n.camel}.${key && few ? `distinct(${count}, '${key.name}'` : `many(${count}`}`;
  const over = pointed.length || dated ? 'each' : scoped ? 'same' : 'none';
  const add = [
    `await prisma.${n.modelCamel}.createMany({`,
    over === 'each'
      ? inside(`data: ${many}, (faker${dated ? ', i' : ''}) => ({`, inside(laid), '})),')
      : `  data: ${many}${over === 'same' ? ', { organizationId }' : ''}),`,
    unique && !single && '  skipDuplicates: true,',
    '});',
  ];
  const example = [
    scoped && 'organizationId',
    ...others.filter((ref) => !ref.field.optional).map((ref) => ref.field.name),
  ].filter(Boolean);
  const demo = ['prisma', dated && 'now'].filter(Boolean).join(', ');

  const file = lines(
    `import { ${seeds.join(', ')} } from '@rawasi/seed';`,
    helpers.length > 0 && `import { ${helpers.join(', ')} } from '@rawasi/shared';`,
    lists.length > 0 && `import { ${once(lists).join(', ')} } from '${enums}';`,
    "import type { Demo } from '../index';",
    '',
    '/**',
    ` * How a made-up record of ${n.title.toLowerCase()} looks, for \`pnpm db:demo\` and for your tests:`,
    ' *',
    ` *   const ${n.camel} = ${factory}(${given.length ? `{ ${given.join(', ')} }` : ''});`,
    ` *   await prisma.${n.modelCamel}.create({ data: ${n.camel}.make(${example.length ? `{ ${example.join(', ')} }` : ''}) });`,
    ' *',
    " * Each value was chosen by its field's name: make it what your screens should show.",
    ' */',
    `export const ${factory} = (${takes}) =>`,
    first.length > 0
      ? inside(`${made}{`, inside(first, 'return {', inside(row), '};'), '});')
      : inside(`${made}({`, inside(row), '}));'),
    '',
    `/** Adds some ${scoped ? 'to every organization that has none' : 'when there are none'} (\`pnpm db:demo\`). */`,
    `export async function demo${n.pascal}(${given.length ? 'demo' : `{ ${demo} }`}: Demo): Promise<void> {`,
    inside(
      given.length > 0 && `const { ${demo} } = demo;`,
      !scoped && `if (await prisma.${n.modelCamel}.count()) return;`,
      `const ${n.camel} = ${factory}(${given.length ? 'demo' : ''});`,
      queries(true, 'return'),
      scoped
        ? [
            'const organizations = await prisma.organization.findMany({',
            '  select: { id: true },',
            "  orderBy: { createdAt: 'asc' },",
            '});',
            'for (const { id: organizationId } of organizations) {',
            inside(
              `if (await prisma.${n.modelCamel}.count({ where: { organizationId } })) continue;`,
              queries(false, 'continue'),
              add,
            ),
            '}',
          ]
        : add,
    ),
    '}',
  );
  return { file, left: [...left, ...refs.filter((ref) => ref.self).map((ref) => ref.field.name)] };
}
