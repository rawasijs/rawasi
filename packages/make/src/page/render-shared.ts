import { humanize, lines } from '../render';
import type { PageField, PageSpec } from './openapi';

/** Every spelling a page's files use, from its resource and the API's schema names. */
export interface PageNames {
  /** `invoice-items`: the route, the folders, the permission resource. */
  kebab: string;
  /** `invoiceItems`: the strings' section, the client's group, the query key. */
  camel: string;
  /** `InvoiceItems`: the page and the hooks (`InvoiceItemsPage`, `useInvoiceItemsData`). */
  pascal: string;
  /** `InvoiceItem`: the types (`InvoiceItem`, `CreateInvoiceItem`) and the form. */
  model: string;
  /** `invoiceItem`: the form's functions (`invoiceItemValues`). */
  modelCamel: string;
  /** `@acme`: the project's own packages. */
  scope: string;
}

/** The project's type names for a page (aliases of the API's schemas). */
export const typeNames = (p: PageNames) => ({
  row: p.model,
  create: `Create${p.model}`,
  update: `Update${p.model}`,
  query: `${p.model}Query`,
  export: `${p.model}ExportQuery`,
});

/** A value of each kind for tests: a row the API could return, a body it would take. */
export function sample(f: PageField): string {
  switch (f.kind) {
    case 'string':
      return "'Sample one'";
    case 'text':
      return "'Some longer text'";
    case 'int':
      return '3';
    case 'money':
      return '12_345';
    case 'boolean':
      return 'true';
    case 'date':
      return "'2026-01-15'";
    case 'datetime':
      return "'2026-01-15T09:00:00.000Z'";
    case 'mobile':
      return "'+966551234567'";
    case 'enum':
      return `'${f.values![0]}'`;
    case 'uuid':
    case 'ref':
      return "'7d2c1a40-3e8b-4f6a-9c1d-2b5e8f0a1c33'";
  }
}

/** The page's row and body in a test: every field with its sample. */
export const sampleBody = (fields: PageField[]) =>
  `{ ${fields.map((f) => `${f.name}: ${sample(f)}`).join(', ')} }`;

// ── packages/api-types ────────────────────────────────────────────────────────

export function apiTypes(spec: PageSpec, p: PageNames): string {
  const t = typeNames(p);
  return lines(
    `export type ${t.row} = Schemas['${spec.schemas.row}'];`,
    spec.schemas.create ? `export type ${t.create} = Schemas['${spec.schemas.create}'];` : null,
    spec.schemas.update ? `export type ${t.update} = Schemas['${spec.schemas.update}'];` : null,
    `export type ${t.query} = QueryOf<'${spec.path}'>;`,
    spec.routes.export ? `export type ${t.export} = QueryOf<'${spec.path}/export'>;` : null,
  );
}

// ── packages/api-client ───────────────────────────────────────────────────────

/** The names the client's group needs from api-types, for its import list. */
export function apiClientImports(spec: PageSpec, p: PageNames): string {
  const t = typeNames(p);
  return lines(
    `  ${t.row},`,
    spec.routes.create ? `  ${t.create},` : null,
    spec.routes.update ? `  ${t.update},` : null,
    `  ${t.query},`,
    spec.routes.export ? `  ${t.export},` : null,
  );
}

export function apiClientGroup(spec: PageSpec, p: PageNames): string {
  const t = typeNames(p);
  const route = p.kebab;
  return lines(
    `    ${p.camel}: {`,
    `      list: (query: ${t.query} = {}) => http.get<Page<${t.row}>>('${route}', { query }),`,
    spec.routes.export
      ? [
          '      /** The whole list as an Excel or CSV file, with its filters. */',
          `      export: (query: ${t.export} = {}) => http.get<Blob>('${route}/export', { query, responseType: 'blob', timeoutMs: FILE_TIMEOUT_MS }),`,
        ]
      : null,
    spec.routes.get ? `      get: (id: string) => http.get<${t.row}>(\`${route}/\${id}\`),` : null,
    spec.routes.create
      ? `      create: (body: ${t.create}) => http.post<${t.row}>('${route}', body),`
      : null,
    spec.routes.update
      ? `      update: (id: string, body: ${t.update}) => http.patch<${t.row}>(\`${route}/\${id}\`, body),`
      : null,
    spec.routes.remove
      ? `      remove: (id: string) => http.delete<void>(\`${route}/\${id}\`),`
      : null,
    '    },',
  );
}

// ── packages/strings ──────────────────────────────────────────────────────────

const quote = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

export function navEntry(p: PageNames, title: string): string {
  return `    ${p.camel}: ${quote(title)},\n`;
}

/** The page's own words: its title, its fields' labels, its values' names. */
export function stringsSection(
  spec: PageSpec,
  p: PageNames,
  title: string,
  labels: Map<string, string>,
): string {
  const enums = spec.fields.filter((f) => f.kind === 'enum');
  return lines(
    `  ${p.camel}: {`,
    `    title: ${quote(title)},`,
    '    fields: {',
    spec.fields.map((f) => `      ${f.name}: ${quote(labels.get(f.name) ?? humanize(f.name))},`),
    '    },',
    enums.length
      ? [
          '    values: {',
          enums.map((f) => [
            `      ${f.name}: {`,
            f.values!.map((v) => `        ${v}: ${quote(labels.get(`${f.name}.${v}`) ?? v)},`),
            '      },',
          ]),
          '    },',
        ]
      : null,
    '  },',
  );
}

// ── packages/shared: the form's values and body, the same on the web and the phone ──

export function sharedForm(spec: PageSpec, p: PageNames): string {
  const t = typeNames(p);
  const fields = spec.fields;
  const has = (...k: PageField['kind'][]) => fields.some((f) => k.includes(f.kind));
  const empty = (f: PageField) => (f.nullable ? 'null' : 'undefined');
  const formHelpers = [
    'type FormErrors',
    has('date') ? 'isCivilDate' : null,
    has('datetime') ? 'fromLocalInput' : null,
    has('int') ? 'parseWhole' : null,
    has('datetime') ? 'toLocalInput' : null,
  ].filter(Boolean);
  const formatHelpers = [has('money') ? 'parseSar' : null, has('money') ? 'sarInput' : null].filter(
    Boolean,
  );
  const valueType = (f: PageField) => (f.kind === 'boolean' ? 'boolean' : 'string');
  const start = (f: PageField) => {
    const v = `row?.${f.name}`;
    switch (f.kind) {
      case 'boolean':
        return `${v} ?? false`;
      case 'int':
        return `${v} === undefined || ${v} === null ? '' : String(${v})`;
      case 'money':
        return `sarInput(${v})`;
      case 'datetime':
        return `toLocalInput(${v})`;
      default:
        return `${v} ?? ''`;
    }
  };
  // Each field: what is checked, and what goes in the body.
  const check = (f: PageField): string[] => {
    const v = `v.${f.name}`;
    const req = !f.optional;
    switch (f.kind) {
      case 'boolean':
        return [];
      case 'int':
      case 'money': {
        const parse = f.kind === 'int' ? `parseWhole(${v})` : `parseSar(${v})`;
        const bad = f.kind === 'int' ? 'common.invalidNumber' : 'common.invalidAmount';
        return [
          `  const ${f.name} = ${parse};`,
          req
            ? `  if (!${v}.trim()) errors.${f.name} = 'common.required';\n  else if (${f.name} === null) errors.${f.name} = '${bad}';`
            : `  if (${v}.trim() && ${f.name} === null) errors.${f.name} = '${bad}';`,
        ];
      }
      case 'datetime':
        return [
          `  const ${f.name} = fromLocalInput(${v});`,
          req
            ? `  if (!${v}.trim()) errors.${f.name} = 'common.required';\n  else if (${f.name} === null) errors.${f.name} = 'common.invalidDate';`
            : `  if (${v}.trim() && ${f.name} === null) errors.${f.name} = 'common.invalidDate';`,
        ];
      case 'date':
        return [
          `  const ${f.name} = ${v}.trim();`,
          req
            ? `  if (!${f.name}) errors.${f.name} = 'common.required';\n  else if (!isCivilDate(${f.name})) errors.${f.name} = 'common.invalidDate';`
            : `  if (${f.name} && !isCivilDate(${f.name})) errors.${f.name} = 'common.invalidDate';`,
        ];
      default:
        return [
          `  const ${f.name} = ${v}.trim();`,
          req ? `  if (!${f.name}) errors.${f.name} = 'common.required';` : null,
        ].filter((l): l is string => l !== null);
    }
  };
  const put = (f: PageField) => {
    switch (f.kind) {
      case 'boolean':
        return `v.${f.name}`;
      case 'int':
      case 'money':
      case 'datetime':
        return f.optional ? `${f.name} ?? ${empty(f)}` : `${f.name}!`;
      case 'enum':
        return f.optional
          ? `(${f.name} || ${empty(f)}) as ${t.create}['${f.name}']`
          : `${f.name} as ${t.create}['${f.name}']`;
      default:
        return f.optional ? `${f.name} || ${empty(f)}` : f.name;
    }
  };
  return lines(
    `import type { ${t.create}, ${t.row} } from '${p.scope}/api-types';`,
    `import { ${formHelpers.join(', ')} } from '../form';`,
    formatHelpers.length ? `import { ${formatHelpers.join(', ')} } from '../format';` : null,
    '',
    `/** The ${humanize(p.camel).toLowerCase()} form as typed: text for every field, a switch for yes/no. */`,
    `export interface ${p.model}Values {`,
    fields.map((f) => `  ${f.name}: ${valueType(f)};`),
    '}',
    '',
    "/** The form's starting values: empty, or the record being changed. */",
    `export function ${p.modelCamel}Values(row?: ${t.row} | null): ${p.model}Values {`,
    '  return {',
    fields.map((f) => `    ${f.name}: ${start(f)},`),
    '  };',
    '}',
    '',
    '/**',
    ' * What the API takes, or what is wrong field by field (keys of the copy). An empty optional',
    ' * field is sent empty, which also clears it on a change.',
    ' */',
    `export function ${p.modelCamel}Body(v: ${p.model}Values): {`,
    `  body: ${t.create} | null;`,
    `  errors: FormErrors<${p.model}Values>;`,
    '} {',
    `  const errors: FormErrors<${p.model}Values> = {};`,
    fields.flatMap(check),
    '  if (Object.keys(errors).length > 0) return { body: null, errors };',
    '  return {',
    '    body: {',
    fields.map((f) => (put(f) === f.name ? `      ${f.name},` : `      ${f.name}: ${put(f)},`)),
    '    },',
    '    errors,',
    '  };',
    '}',
  );
}

export function sharedFormTest(spec: PageSpec, p: PageNames): string {
  const t = typeNames(p);
  const required = spec.fields.filter((f) => !f.optional && f.kind !== 'boolean');
  return lines(
    "import { describe, expect, it } from 'vitest';",
    `import type { ${t.row} } from '${p.scope}/api-types';`,
    `import { ${p.modelCamel}Body, ${p.modelCamel}Values } from './${p.kebab}';`,
    '',
    `const body = ${sampleBody(spec.fields)} as const;`,
    `const row = { id: 'r1', ...body, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' } as ${t.row};`,
    '',
    `describe('the ${humanize(p.camel).toLowerCase()} form', () => {`,
    "  it('gives back what it was given', () => {",
    `    expect(${p.modelCamel}Body(${p.modelCamel}Values(row))).toEqual({ body, errors: {} });`,
    '  });',
    '',
    required.length
      ? [
          "  it('says what is missing before asking the API', () => {",
          `    expect(${p.modelCamel}Body(${p.modelCamel}Values())).toEqual({`,
          '      body: null,',
          `      errors: { ${required.map((f) => `${f.name}: 'common.required'`).join(', ')} },`,
          '    });',
          '  });',
        ]
      : [
          "  it('takes an empty form', () => {",
          `    expect(${p.modelCamel}Body(${p.modelCamel}Values()).errors).toEqual({});`,
          '  });',
        ],
    '});',
  );
}
