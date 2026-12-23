import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  apiModules,
  apiRoot,
  enumValues,
  FIELD_TYPE_HINTS,
  FIELD_TYPES,
  fieldNameProblem,
  fieldsText,
  fieldToken,
  labelsText,
} from '../index';

describe('the questions’ answers as --fields', () => {
  it('writes each field as the option takes it', () => {
    expect(fieldToken({ name: 'number', type: 'string', optional: false })).toBe('number:string');
    expect(fieldToken({ name: 'dueDate', type: 'date', optional: true })).toBe('dueDate:date?');
    expect(fieldToken({ name: 'driver', type: 'name', optional: false })).toBe('driver:name');
    expect(fieldToken({ name: 'customerId', type: 'ref', ref: 'customers', optional: false })).toBe(
      'customerId:ref:customers',
    );
    expect(
      fieldToken({ name: 'status', type: 'enum', values: ['draft', 'paid'], optional: true }),
    ).toBe('status:enum:draft|paid?');
  });

  it('joins them, checked by the generator’s own rules', () => {
    expect(
      fieldsText([
        { name: 'number', type: 'string', optional: false },
        { name: 'amount', type: 'money', optional: false },
      ]),
    ).toBe('number:string amount:money');
    expect(() =>
      fieldsText([{ name: 'owner', type: 'ref', ref: 'users', optional: false }]),
    ).toThrow(/ending in Id/);
  });

  it('names a field the generator would refuse before it is asked for its type', () => {
    expect(fieldNameProblem('dueDate', [])).toBeUndefined();
    expect(fieldNameProblem('Due date', [])).toMatch(/camelCase/);
    expect(fieldNameProblem('createdAt', [])).toMatch(/added for you/);
    expect(fieldNameProblem('amount', ['amount'])).toMatch(/already/);
  });

  it('reads an enum’s values however they are separated', () => {
    expect(enumValues('Draft, sent  paid|on_hold')).toEqual(['draft', 'sent', 'paid', 'on_hold']);
    expect(enumValues(' , ')).toEqual([]);
  });

  it('writes the Arabic labels as make:page takes them, the empty ones left out', () => {
    expect(labelsText({ number: 'رقم الفاتورة', amount: ' المبلغ ', note: '' })).toBe(
      'number=رقم الفاتورة, amount=المبلغ',
    );
    expect(labelsText({ note: '' })).toBeUndefined();
    expect(() => labelsText({ note: 'أ، ب, ج' })).toThrow(/comma/);
  });

  it('has a hint for every type', () => {
    for (const t of FIELD_TYPES) expect(FIELD_TYPE_HINTS[t], t).toBeTruthy();
  });
});

describe('the project around the command', () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  });
  const project = () => {
    const root = mkdtempSync(join(tmpdir(), 'make-ask-'));
    dirs.push(root);
    const api = join(root, 'apps/api');
    for (const m of ['users', 'roles']) mkdirSync(join(api, 'src/modules', m), { recursive: true });
    mkdirSync(join(api, 'prisma'));
    writeFileSync(join(api, 'src/app.module.ts'), '');
    writeFileSync(join(api, 'src/modules/README.md'), '');
    mkdirSync(join(root, 'apps/web/src'), { recursive: true });
    return { root, api };
  };

  it('finds the API from its folder, from the root and from another app', () => {
    const { root, api } = project();
    expect(apiRoot(api)).toBe(api);
    expect(apiRoot(join(api, 'src/modules/users'))).toBe(api);
    expect(apiRoot(root)).toBe(api);
    expect(apiRoot(join(root, 'apps/web/src'))).toBe(api);
    expect(apiRoot(tmpdir())).toBeUndefined();
  });

  it('lists its modules, folders only, in order', () => {
    const { api } = project();
    expect(apiModules(api)).toEqual(['roles', 'users']);
    expect(apiModules(join(api, 'nowhere'))).toEqual([]);
  });
});
