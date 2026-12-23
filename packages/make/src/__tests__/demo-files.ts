import { createRequire } from 'node:module';
import { runInThisContext } from 'node:vm';
import { SAUDI_CITIES, type ArabicFaker, type Factory } from '@rawasi/seed';
import ts from 'typescript';
import { demoFile } from '../demo';
import { parseFields, type Field } from '../fields';
import { names, type Names } from '../names';
import type { Ref } from '../render';

/** Which records the refs of these tests are found among: the organization's own, unless told. */
const SCOPES: Record<string, Ref['scope']> = {
  users: 'member',
  countries: 'none',
  regions: 'none',
  governorates: 'none',
  cities: 'none',
};

export interface Given {
  scoped?: boolean;
  places?: boolean;
  singular?: string;
}
export interface DemoModule {
  names: Names;
  fields: Field[];
  /** `prisma/demo/modules/<module>.ts`, as `make:module` writes it before Prettier. */
  file: string;
}

/** A module with these fields (`make:module <resource> --fields "<spec>"`), and its made-up data. */
export function demoModule(
  resource: string,
  spec: string,
  { scoped = true, places = true, singular }: Given = {},
): DemoModule {
  const n = names(resource, singular);
  const fields = parseFields(spec).map((f) =>
    f.type === 'enum' ? { ...f, enumName: 'Kind', enumConst: `${f.name.toUpperCase()}_VALUES` } : f,
  );
  const refs = fields
    .filter((f) => f.type === 'ref')
    .map((field): Ref => {
      const { table, model, modelCamel } = names(field.ref!);
      return {
        field,
        model,
        modelCamel,
        table,
        back: n.camel,
        self: table === n.table,
        known: [],
        scope: scoped ? (SCOPES[table] ?? 'organization') : 'none',
      };
    });
  const { file } = demoFile(
    {
      names: n,
      columns: fields,
      refs,
      scoped,
      dated: true,
      unique: false,
      enums: `../../../src/modules/${n.kebab}/${n.kebab}.enums`,
    },
    { places },
  );
  return { names: n, fields, file };
}

/** A made-up record, by column. */
export type Row = Record<string, unknown>;
/** The day these tests run on, whatever the clock says. */
export const NOW = new Date('2026-12-23T09:00:00.000Z');
export const TODAY = '2026-12-23';

const cities = SAUDI_CITIES.map((city) => ({
  ...city,
  id: `city:${city.code}`,
  governorateId: `governorate:${city.governorate}`,
  regionId: `region:${city.region}`,
  countryId: 'country:SA',
}));
/** `demoPlaces` of the starter, with no database. */
const places = {
  city: (faker: ArabicFaker) => faker.city(cities),
  country: (faker: ArabicFaker) => {
    const country = faker.country();
    return { ...country, id: `country:${country.code}` };
  },
};

/**
 * Runs one of these files for real, with @rawasi/seed: its factory, and what its part of
 * `pnpm db:demo` adds to a database that has two organizations and three records of each table its
 * refs point at.
 */
export async function run({ names: n, fields, file }: DemoModule) {
  const { outputText } = ts.transpileModule(file, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2023 },
  });
  const enums = Object.fromEntries(
    fields.filter((f) => f.type === 'enum').map((f) => [f.enumConst!, f.values]),
  );
  const real = createRequire(__filename);
  const load = (id: string): unknown => (id.startsWith('@rawasi/') ? real(id) : enums);
  const exports: Record<string, (demo: object) => unknown> = {};
  const body = runInThisContext(`(function (require, exports) {${outputText}\n})`) as (
    require: typeof load,
    exported: typeof exports,
  ) => void;
  body(load, exports);

  const added: Row[] = [];
  const three = [1, 2, 3].map((i) => ({ id: `${i}`, userId: `user-${i}` }));
  const table = {
    count: () => Promise.resolve(0),
    findMany: () => Promise.resolve(three),
    createMany: ({ data }: { data: Row[] }) => Promise.resolve(added.push(...data)),
  };
  const organizations = [{ id: 'first' }, { id: 'second' }];
  const prisma = new Proxy(
    {},
    {
      get: (_, model) =>
        model === 'organization'
          ? { findMany: () => Promise.resolve(organizations) }
          : model === n.modelCamel
            ? table
            : { findMany: table.findMany },
    },
  );
  const demo = { prisma, now: NOW, today: TODAY, places };
  await exports[`demo${n.pascal}`]!(demo);
  return { factory: exports[`${n.modelCamel}Factory`]!(demo) as Factory<Row>, added };
}
