import { HttpStatus } from '@nestjs/common';
import { AppError, ERROR_CODES } from '../../../common/error-codes';
import { generatedColumns } from '../../../database/engine';
import type { Db } from '../../../database/prisma.service';
import { Prisma } from '../../../generated/prisma';

/**
 * A record as it was, with what goes with it: read before it is deleted, written back when it is
 * restored. What belongs to what is read from the schema itself (its relations and their
 * `onDelete`), so a table added to it later is kept too, without a word here.
 */
export interface Snapshot {
  /** The record, then what was deleted with it (`onDelete: Cascade`), each after what it belongs to. */
  rows: { model: string; data: Row }[];
  /** What only pointed at them (`onDelete: SetNull`), to point at them again. */
  links: { model: string; where: Row; data: Row }[];
}
type Row = Record<string, Prisma.JsonValue>;
type Values = Record<string, unknown>;
type Model = (typeof Prisma.dmmf.datamodel.models)[number];
type Field = Model['fields'][number];

/** Rows of another table that go with a record without a relation saying so (its revisions). */
export interface AlsoKept {
  model: Prisma.ModelName;
  where: Values;
}

interface Table {
  findMany(q: { where: Values }): Promise<Values[]>;
  findFirst(q: { where: Values }): Promise<Values | null>;
  create(q: { data: Values }): Promise<unknown>;
  updateMany(q: { where: Values; data: Values }): Promise<unknown>;
}

const MODELS = new Map<string, Model>(Prisma.dmmf.datamodel.models.map((m) => [m.name, m]));
const modelOf = (name: string): Model => {
  const model = MODELS.get(name);
  if (!model) throw new Error(`The schema has no model ${name}`);
  return model;
};
const tableOf = (db: Db, model: string): Table =>
  (db as unknown as Record<string, Table>)[model[0]!.toLowerCase() + model.slice(1)]!;

const columnsOf = (model: Model): Field[] =>
  model.fields.filter((f) => f.kind !== 'object' && f.kind !== 'unsupported');
const keyOf = (model: Model): readonly string[] =>
  model.primaryKey?.fields ?? model.fields.filter((f) => f.isId).map((f) => f.name);
/** Its relations that hold the key of another record. */
const parentsOf = (model: Model): Field[] =>
  model.fields.filter((f) => f.kind === 'object' && (f.relationFromFields?.length ?? 0) > 0);
/** Every relation of the schema that points at `name`. */
const childrenOf = (name: string): { model: Model; relation: Field }[] =>
  [...MODELS.values()].flatMap((model) =>
    parentsOf(model)
      .filter((f) => f.type === name)
      .map((relation) => ({ model, relation })),
  );
/** What the database does with a child, when the schema does not say: Prisma's own rule. */
const onDeleteOf = (f: Field): string =>
  f.relationOnDelete ?? (f.isRequired ? 'Restrict' : 'SetNull');

const pick = (row: Values, fields: readonly string[]): Values =>
  Object.fromEntries(fields.map((f) => [f, row[f]]));
/** `{ organizationId: row.id }`: the child's columns, as the parent's row has them. */
const pointing = (relation: Field, parent: Values): Values =>
  Object.fromEntries(
    relation.relationFromFields!.map((from, i) => [from, parent[relation.relationToFields![i]!]]),
  );

/** A value as JSON keeps it, and back as Prisma takes it: by the column's type. */
function toJson(value: unknown): Prisma.JsonValue {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'bigint') return value.toString();
  if (value instanceof Uint8Array) return Buffer.from(value).toString('base64');
  if (Prisma.Decimal.isDecimal(value)) return value.toString();
  return value;
}
function fromJson(field: Field, value: Prisma.JsonValue): unknown {
  if (field.type === 'Json') return value === null ? Prisma.DbNull : value;
  if (value === null) return null;
  if (field.type === 'DateTime') return new Date(value as string);
  if (field.type === 'BigInt') return BigInt(value as string);
  if (field.type === 'Bytes') return Buffer.from(value as string, 'base64');
  return value;
}
const encode = (model: Model, row: Values): Row =>
  Object.fromEntries(columnsOf(model).map((f) => [f.name, toJson(row[f.name])]));
/** Only the columns the schema still has: one removed since is left behind. */
const decode = (model: Model, row: Row): Values =>
  Object.fromEntries(
    columnsOf(model)
      .filter((f) => f.name in row)
      .map((f) => [f.name, fromJson(f, row[f.name]!)]),
  );

/** The record and what is deleted with it, as they are now; null when it is not there. */
export async function takeSnapshot(
  db: Db,
  name: Prisma.ModelName,
  id: string,
  also: readonly AlsoKept[] = [],
): Promise<Snapshot | null> {
  const first = await tableOf(db, name).findFirst({ where: { id } });
  if (!first) return null;
  const rows: Snapshot['rows'] = [];
  const links: Snapshot['links'] = [];
  const seen = new Set<string>();
  const queue: { model: Model; row: Values }[] = [{ model: modelOf(name), row: first }];
  for (const at of queue) {
    const print = `${at.model.name}:${JSON.stringify(encode(at.model, pick(at.row, keyOf(at.model))))}`;
    if (seen.has(print)) continue;
    seen.add(print);
    rows.push({ model: at.model.name, data: encode(at.model, at.row) });
    for (const { model, relation } of childrenOf(at.model.name)) {
      const does = onDeleteOf(relation);
      if (does !== 'Cascade' && does !== 'SetNull') continue;
      const where = pointing(relation, at.row);
      const children = await tableOf(db, model.name).findMany({ where });
      for (const child of children)
        if (does === 'Cascade') queue.push({ model, row: child });
        else
          links.push({
            model: model.name,
            where: encodeSome(model, pick(child, keyOf(model))),
            data: encodeSome(model, where),
          });
    }
  }
  for (const { model: other, where } of also)
    for (const row of await tableOf(db, other).findMany({ where }))
      rows.push({ model: other, data: encode(modelOf(other), row) });
  return { rows, links };
}
const encodeSome = (model: Model, values: Values): Row => {
  const all = encode(model, values);
  return Object.fromEntries(Object.keys(values).map((k) => [k, all[k] ?? null]));
};
const decodeSome = (model: Model, values: Row): Values => decode(model, values);

/**
 * Writes it back with the ids it had, inside the caller's transaction. What it pointed at and is no
 * longer there is left empty where it may be; where it may not, it cannot come back before that does.
 */
export async function putBack(tx: Db, { rows, links }: Snapshot): Promise<void> {
  const kept = await generatedColumns(tx);
  const later: Snapshot['links'] = [];
  const back = new Map<string, Values[]>();
  const isBack = (model: string, where: Values) =>
    (back.get(model) ?? []).some((r) => Object.entries(where).every(([k, v]) => r[k] === v));
  for (const { model: name, data } of rows) {
    // A table removed from the app since: nothing to put it in.
    const model = MODELS.get(name);
    if (!model) continue;
    const row = decode(model, data);
    for (const relation of parentsOf(model)) {
      const from = relation.relationFromFields!;
      if (from.some((f) => row[f] === null || row[f] === undefined)) continue;
      const parent = Object.fromEntries(
        from.map((f, i) => [relation.relationToFields![i]!, row[f]]),
      );
      if (isBack(relation.type, parent)) continue;
      if (await tableOf(tx, relation.type).findFirst({ where: parent })) continue;
      const empty = from.filter((f) => !model.fields.find((c) => c.name === f)!.isRequired);
      if (empty.length === 0) throw parentGone(relation.type);
      // One that comes back after it is pointed at once it is there.
      if (rows.some((r) => r.model === relation.type && matches(r.data, parent)))
        later.push({
          model: name,
          where: pickRow(data, keyOf(model)),
          data: pickRow(data, empty),
        });
      for (const f of empty) row[f] = null;
    }
    const own = columnsOf(model).filter(
      (f) => f.name in row && !kept.has(`${model.dbName ?? name}.${f.dbName ?? f.name}`),
    );
    await tableOf(tx, name).create({
      data: pick(
        row,
        own.map((f) => f.name),
      ),
    });
    back.set(name, [...(back.get(name) ?? []), row]);
  }
  for (const { model: name, where, data } of [...later, ...links]) {
    const model = MODELS.get(name);
    if (!model) continue;
    // Pointed at something else since: it stays so.
    const empty = Object.fromEntries(
      Object.keys(data)
        .filter((k) => !model.fields.find((c) => c.name === k)?.isRequired)
        .map((k) => [k, null]),
    );
    await tableOf(tx, name).updateMany({
      where: { ...decodeSome(model, where), ...empty },
      data: decodeSome(model, data),
    });
  }
}
const pickRow = (row: Row, fields: readonly string[]): Row =>
  Object.fromEntries(fields.map((f) => [f, row[f] ?? null]));
const matches = (row: Row, where: Values) => Object.entries(where).every(([k, v]) => row[k] === v);

const parentGone = (model: string) =>
  AppError.of(
    HttpStatus.CONFLICT,
    ERROR_CODES.TRASH_PARENT_GONE,
    'What it belongs to was deleted: restore that first',
    { meta: { model } },
  );
