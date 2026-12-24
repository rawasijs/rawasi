import { humanize, lines } from '../render';
import { MakeError } from '../write';
import type { PageField, PageFilter, PageSpec } from './openapi';
import { sampleBody, typeNames, type PageNames } from './render-shared';

/** A yes/no by this name is whether the site shows it: a switch in the row, as the CMS has. */
const PUBLISHED = 'isPublished';
/** Text written left to right in an Arabic form: an address of the web, a name in English. */
const LEFT_TO_RIGHT = /(?:[uU]rl|[lL]ink|[wW]ebsite|En)$/;

const labelOf = (name: string, p: PageNames) => `t('${p.camel}.fields.${name}')`;
const valueOf = (f: { name: string }, value: string, p: PageNames) =>
  `t('${p.camel}.values.${f.name}.${value}')`;
const isPublished = (f: { name: string; kind: string }) =>
  f.name === PUBLISHED && f.kind === 'boolean';

/** What a module's pages are, by the routes it has. */
export function webShape(spec: PageSpec) {
  const form = spec.schemas.create !== undefined && (spec.routes.create || spec.routes.update);
  if (form && !spec.routes.get)
    throw new MakeError(
      `GET ${spec.path}/{id} is missing: a record opens on a page of its own, read by its id`,
    );
  return {
    /** Each record has a page of its own. */
    record: spec.routes.get,
    /** … with fields to type in; without, what is known of it. */
    form,
    /** Its files are added and exported. */
    imports: spec.routes.export && spec.routes.create,
  };
}

/** A field of `r` as text: a record's name, where only words may be. */
function textOf(f: PageField, r: string, p: PageNames): string {
  const v = `${r}.${f.name}`;
  switch (f.kind) {
    case 'money': {
      const amount = `\`\${money(${v})} \${t('common.sar')}\``;
      return f.optional ? `${v} === null || ${v} === undefined ? '—' : ${amount}` : amount;
    }
    case 'int':
      return f.optional ? `String(${v} ?? '—')` : `String(${v})`;
    case 'boolean':
      return `t(${v} ? 'common.yes' : 'common.no')`;
    case 'date':
      return `civilDate(${v})`;
    case 'datetime':
      return `instantDate(${v})`;
    case 'mobile':
      return `mobile(${v})`;
    case 'enum':
      return f.optional
        ? `${v} ? t(\`${p.camel}.values.${f.name}.\${${v}}\`) : '—'`
        : `t(\`${p.camel}.values.${f.name}.\${${v}}\`)`;
    case 'uuid':
    case 'ref':
      return `${f.optional ? `(${v} ?? ${r}.id)` : v}.slice(0, 8)`;
    default:
      return f.optional ? `${v} || '—'` : v;
  }
}

/** A field of `r` as a list or a page shows it: a state on a chip, a mobile left to right. */
function shownOf(f: PageField, r: string, p: PageNames): string {
  const v = `${r}.${f.name}`;
  switch (f.kind) {
    case 'int':
      return f.optional ? `${v} ?? '—'` : v;
    case 'boolean':
      return `<Chip tone={${v} ? 'brand' : 'stone'}>{${textOf(f, r, p)}}</Chip>`;
    case 'mobile':
      return `<bdi dir="ltr">{${textOf(f, r, p)}}</bdi>`;
    case 'enum': {
      const chip = `<Chip>{t(\`${p.camel}.values.${f.name}.\${${v}}\`)}</Chip>`;
      return f.optional ? `${v} ? ${chip} : '—'` : chip;
    }
    default:
      return textOf(f, r, p);
  }
}

/** The formatting helpers some fields are shown with. */
const helpers = (shown: PageField[]) =>
  [
    shown.some((f) => f.kind === 'date') ? 'civilDate' : null,
    shown.some((f) => f.kind === 'datetime') ? 'instantDate' : null,
    shown.some((f) => f.kind === 'mobile') ? 'mobile' : null,
    shown.some((f) => f.kind === 'money') ? 'money' : null,
  ].filter((x): x is string => x !== null);
const chipped = (shown: PageField[]) =>
  shown.some((f) => f.kind === 'boolean' || f.kind === 'enum');

/** What a record is called: its first short text, else the first thing its list shows. */
const leadOf = (spec: PageSpec) => spec.label ?? spec.columns[0] ?? spec.fields[0];
const nameOf = (spec: PageSpec, r: string, p: PageNames) => {
  const lead = leadOf(spec);
  return lead ? textOf(lead, r, p) : `${r}.id.slice(0, 8)`;
};

// ── The list ──────────────────────────────────────────────────────────────────

/** One filter of the list, as `RecordsPage` takes it. */
function filterOf(f: PageFilter, spec: PageSpec, p: PageNames): string[] {
  if (isPublished(f)) return ["          { kind: 'published' },"];
  const label = labelOf(f.name, p);
  // «العميل: الكل»: beside others, «الكل» alone would not say of what.
  const all = `            all: \`\${${label}}: \${t('common.all')}\`,`;
  if (f.kind === 'ref')
    return [
      '          {',
      "            kind: 'lookup',",
      `            key: '${f.name}',`,
      `            label: ${label},`,
      all,
      `            resource: '${f.ref!.resource}',`,
      '          },',
    ];
  // One of them shows its choices as tabs; the rest open theirs.
  const tabs = f.name === spec.filter?.name;
  return [
    '          {',
    `            kind: '${tabs ? 'tabs' : 'select'}',`,
    `            key: '${f.name}',`,
    `            label: ${label},`,
    ...(tabs ? [] : [all]),
    '            options: [',
    ...(f.kind === 'enum'
      ? f.values!.map((v) => `              { value: '${v}', label: ${valueOf(f, v, p)} },`)
      : ['true', 'false'].map(
          (v) =>
            `              { value: '${v}', label: \`\${${label}}: \${t('common.${v === 'true' ? 'yes' : 'no'}')}\` },`,
        )),
    '            ],',
    '          },',
  ];
}

export function webList(spec: PageSpec, p: PageNames): string {
  const shape = webShape(spec);
  const lead = leadOf(spec);
  const published = spec.routes.update ? spec.fields.find(isPublished) : undefined;
  const columns = (spec.label ? spec.columns : spec.columns.slice(1)).filter(
    (f) => f.name !== published?.name,
  );
  const shown = [lead, ...columns].filter((f): f is PageField => f !== undefined);
  const uses = helpers(shown);
  return lines(
    "import { useTranslation } from 'react-i18next';",
    uses.length ? `import { ${uses.join(', ')} } from '${p.scope}/shared';` : null,
    "import { api } from '@/api/client';",
    "import { keys } from '@/api/keys';",
    chipped(columns) ? "import { Chip } from '@/components/Chip';" : null,
    "import { RecordsPage } from '@/components/records/RecordsPage';",
    '',
    `/** ${humanize(p.camel)}: the list (search, filters, 20 a page)${shape.record ? ', each opened on a page of its own' : ''}. Made by \`rawasi make:page ${p.kebab}\`. */`,
    `export function ${p.pascal}Page() {`,
    '  const { t } = useTranslation();',
    '  return (',
    '    <RecordsPage',
    `      resource="${spec.permissions.view.split(':')[0]!}"`,
    `      queryKey={keys.${p.camel}}`,
    `      source={api.${p.camel}}`,
    shape.record ? `      to="/${p.kebab}"` : null,
    `      title={t('${p.camel}.title')}`,
    shape.form && spec.routes.create ? "      add={t('common.add')}" : null,
    "      empty={t('common.empty')}",
    '      icon="list"',
    spec.search ? "      searchPlaceholder={t('common.searchPlaceholder')}" : null,
    spec.filters.length
      ? ['      filters={[', spec.filters.map((f) => filterOf(f, spec, p)), '      ]}']
      : null,
    '      lead={{',
    `        label: ${lead ? labelOf(lead.name, p) : `t('${p.camel}.title')`},`,
    `        title: (r) => ${nameOf(spec, 'r', p)},`,
    '      }}',
    '      columns={[',
    columns.map((f) => [
      '        {',
      `          key: '${f.name}',`,
      `          label: ${labelOf(f.name, p)},`,
      ['money', 'int'].includes(f.kind) ? "          className: 'num'," : null,
      `          cell: (r) => ${shownOf(f, 'r', p)},`,
      '        },',
    ]),
    '      ]}',
    published
      ? [
          '      publish={{',
          `        of: (r) => r.${PUBLISHED}${published.optional ? ' ?? false' : ''},`,
          `        save: (id, on) => api.${p.camel}.update(id, { ${PUBLISHED}: on }),`,
          '      }}',
        ]
      : null,
    shape.imports ? '      imports' : null,
    '    />',
    '  );',
    '}',
  );
}

// ── A record's own page ───────────────────────────────────────────────────────

/** The part one field is typed in, and the parts a form needs. */
function control(f: PageField, p: PageNames): { part: string; code: string[] } {
  const own = `form={form} name="${f.name}" label={${labelOf(f.name, p)}}`;
  const optional = f.optional ? ' optional' : '';
  const text = (more: string) => ({
    part: 'TextField',
    code: [`<TextField ${own}${more}${optional} />`],
  });
  switch (f.kind) {
    case 'boolean':
      return { part: 'SwitchField', code: [`<SwitchField ${own} />`] };
    case 'money':
      return { part: 'MoneyField', code: [`<MoneyField ${own}${optional} />`] };
    case 'text':
      return text(' rows={4} wide');
    case 'int':
      return text(' numeric');
    case 'mobile':
      return text(' type="tel" ltr');
    case 'uuid':
      return text(' ltr');
    case 'date':
      return text(' type="date" ltr');
    case 'datetime':
      return text(' type="datetime-local" ltr');
    case 'enum':
      return {
        part: 'ChoiceField',
        code: [
          `<ChoiceField ${own}${optional}`,
          "  empty={t('common.pick')}",
          '  options={[',
          ...f.values!.map((v) => `    { value: '${v}', label: ${valueOf(f, v, p)} },`),
          '  ]}',
          '/>',
        ],
      };
    case 'ref':
      return {
        part: 'LookupField',
        code: [
          `<LookupField ${own} resource="${f.ref!.resource}"${f.optional ? " none={t('common.none')}" : ''} />`,
        ],
      };
    default:
      if (/[eE]mail$/.test(f.name)) return text(' type="email" ltr');
      return text(LEFT_TO_RIGHT.test(f.name) ? ' ltr' : '');
  }
}

/**
 * A record's page: a new one's at `/<resource>/new`, a saved one's at `/<resource>/<id>`.
 * `attachments`: the project has them (components/Attachments.tsx), and a saved record shows its
 * files beside its fields.
 */
export function webRecord(spec: PageSpec, p: PageNames, attachments = false): string {
  const t = typeNames(p);
  const shape = webShape(spec);
  const resource = spec.permissions.view.split(':')[0]!;
  const lead = leadOf(spec);
  const removable = spec.routes.remove;
  const fields = shape.form ? spec.fields.map((f) => control(f, p)) : [];
  const parts = [...new Set(fields.map((f) => f.part))].sort();
  // Nothing to type: what is known of it, but the ids of others.
  const facts = shape.form
    ? []
    : spec.fields.filter((f) => f !== lead && f.kind !== 'uuid' && f.kind !== 'ref');
  const uses = helpers([...(lead ? [lead] : []), ...facts]);
  const aside = [
    spec.dated ? '<AboutCard row={row} />' : null,
    attachments
      ? `<AsideCard><Attachments entityType="${p.kebab}" entityId={row.id} /></AsideCard>`
      : null,
  ].filter((x): x is string => x !== null);
  const layout = [
    spec.dated ? 'AboutCard' : null,
    attachments || !shape.form ? 'AsideCard' : null,
    shape.form ? 'FormSection' : null,
    'OpenRecord',
    'RecordPage',
    'type ListLink',
  ].filter((x): x is string => x !== null);
  // A page that only shows a record has it, always: there is no new one to make here.
  const opened = `<${p.model}Record row={row} back={back} />`;
  return lines(
    "import { useTranslation } from 'react-i18next';",
    `import type { ${t.row} } from '${p.scope}/api-types';`,
    uses.length || shape.form
      ? `import { ${[...uses, ...(shape.form ? [`${p.modelCamel}Body`, `${p.modelCamel}Values`] : [])].sort().join(', ')} } from '${p.scope}/shared';`
      : null,
    "import { api } from '@/api/client';",
    "import { keys } from '@/api/keys';",
    attachments ? "import { Attachments } from '@/components/Attachments';" : null,
    chipped(facts) ? "import { Chip } from '@/components/Chip';" : null,
    shape.form ? null : "import { Facts } from '@/components/Facts';",
    parts.length ? `import { ${parts.join(', ')} } from '@/components/records/fields';` : null,
    `import { ${layout.join(', ')} } from '@/components/records/RecordPage';`,
    shape.form ? "import { useRecord } from '@/components/records/useRecord';" : null,
    '',
    `/** One of the ${humanize(p.camel).toLowerCase()} on a page of its own${shape.form && spec.routes.create ? ', a new one or a saved one' : ''}. Made by \`rawasi make:page ${p.kebab}\`. */`,
    `export function ${p.model}Page() {`,
    '  const { t } = useTranslation();',
    '  return (',
    '    <OpenRecord',
    `      queryKey={keys.${p.camel}}`,
    `      read={api.${p.camel}.get}`,
    `      back={{ to: '/${p.kebab}', label: t('${p.camel}.title') }}`,
    '    >',
    `      {(row, back) => ${shape.form ? opened : `row && ${opened}`}}`,
    '    </OpenRecord>',
    '  );',
    '}',
    '',
    `function ${p.model}Record({ row, back }: { row: ${t.row}${shape.form ? ' | undefined' : ''}; back: ListLink }) {`,
    '  const { t } = useTranslation();',
    shape.form
      ? [
          '  const form = useRecord({',
          '    row,',
          `    start: ${p.modelCamel}Values,`,
          `    check: ${p.modelCamel}Body,`,
          spec.routes.create ? `    create: api.${p.camel}.create,` : null,
          spec.routes.update ? `    update: api.${p.camel}.update,` : null,
          `    queryKey: keys.${p.camel},`,
          '  });',
        ]
      : null,
    shape.form
      ? `  const name = row ? ${nameOf(spec, 'row', p)} : '';`
      : `  const name = ${nameOf(spec, 'row', p)};`,
    '  return (',
    '    <RecordPage',
    `      resource="${resource}"`,
    `      queryKey={keys.${p.camel}}`,
    '      row={row}',
    shape.form ? '      form={form}' : null,
    '      back={back}',
    shape.form
      ? `      title={row ? name : t('records.addTo', { list: t('${p.camel}.title') })}`
      : '      title={name}',
    shape.form && spec.routes.create ? '      again' : null,
    shape.form && !spec.routes.update ? '      editable={!row}' : null,
    removable
      ? [
          '      remove={',
          `        ${shape.form ? 'row && ' : ''}{`,
          `          run: () => api.${p.camel}.remove(row.id),`,
          "          title: t('records.removeTitle', { name }),",
          '        }',
          '      }',
        ]
      : null,
    aside.length
      ? [
          '      aside={',
          shape.form ? '        row && (' : null,
          aside.length > 1 ? ['<>', aside, '</>'] : aside,
          shape.form ? '        )' : null,
          '      }',
        ]
      : null,
    '    >',
    shape.form
      ? [
          "      <FormSection title={t('records.details')}>",
          fields.map((f) => f.code.map((l) => `        ${l}`)),
          '      </FormSection>',
        ]
      : [
          "      <AsideCard title={t('records.details')}>",
          '        <Facts',
          '          facts={[',
          facts.map((f) => `            [${labelOf(f.name, p)}, ${shownOf(f, 'row', p)}],`),
          '          ]}',
          '        />',
          '      </AsideCard>',
        ],
    '    </RecordPage>',
    '  );',
    '}',
  );
}

// ── Their test ────────────────────────────────────────────────────────────────

export function webTest(spec: PageSpec, p: PageNames, attachments = false): string {
  const t = typeNames(p);
  const shape = webShape(spec);
  const routes = Object.entries({
    list: true,
    get: spec.routes.get,
    create: spec.routes.create,
    update: spec.routes.update,
    remove: spec.routes.remove,
    export: spec.routes.export,
  }).flatMap(([name, has]) => (has ? [`${name}: vi.fn()`] : []));
  const refs = spec.fields.some((f) => f.kind === 'ref');
  const required = spec.fields.some((f) => !f.optional && f.kind !== 'boolean');
  const label = spec.label;
  const called = label?.kind === 'mobile' ? "'055 123 4567'" : "'Sample one'";
  // A line of text to change; its sample is the same in every one.
  const text = shape.form ? spec.fields.find((f) => f.kind === 'string') : undefined;
  const user =
    Boolean(text && spec.routes.update) || (shape.form && spec.routes.create && required);
  const list = `<${p.pascal}Page />`;
  const record = `<${p.model}Page />`;
  const saved = `path: '/${p.kebab}/:id', at: '/${p.kebab}/r1'`;
  const api = "    const { api } = await import('@/api/client');";
  return lines(
    "import { screen } from '@testing-library/react';",
    user || spec.routes.export ? "import userEvent from '@testing-library/user-event';" : null,
    "import { beforeEach, describe, expect, it, vi } from 'vitest';",
    `import type { ${t.row} } from '${p.scope}/api-types';`,
    "import type * as Client from '@/api/client';",
    "import { renderScreen } from '@/test/render';",
    shape.record ? `import { ${p.model}Page } from './${p.model}Page';` : null,
    `import { ${p.pascal}Page } from './${p.pascal}Page';`,
    '',
    "vi.mock('@/api/client', async (original) => ({",
    '  ...(await original<typeof Client>()),',
    '  api: {',
    `    ${p.camel}: { ${routes.join(', ')} },`,
    refs
      ? '    lookup: vi.fn().mockResolvedValue({ data: [], meta: { total: 0, page: 1, limit: 15, totalPages: 0 } }),'
      : null,
    attachments && shape.record
      ? '    attachments: { list: vi.fn().mockResolvedValue([]) },'
      : null,
    '  },',
    '}));',
    '',
    `const row = { id: 'r1', ...(${sampleBody(spec.fields)} as const), createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' } as ${t.row};`,
    '',
    `describe('the ${humanize(p.camel).toLowerCase()} pages', () => {`,
    '  beforeEach(async () => {',
    api,
    `    vi.mocked(api.${p.camel}.list).mockResolvedValue({`,
    '      data: [row],',
    '      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },',
    '    });',
    shape.record ? `    vi.mocked(api.${p.camel}.get).mockResolvedValue(row);` : null,
    '  });',
    '',
    `  it('list the API’s rows, 20 a page${shape.record ? ', each opened on its own page' : ''}', async () => {`,
    api,
    `    renderScreen(${list});`,
    shape.record
      ? `    expect(${label ? `await screen.findByRole('link', { name: ${called} })` : "(await screen.findAllByRole('link')).at(-1)"}).toHaveAttribute('href', '/${p.kebab}/r1');`
      : label
        ? `    expect(await screen.findByRole('rowheader', { name: ${called} })).toBeInTheDocument();`
        : "    expect(await screen.findAllByRole('row')).toHaveLength(2);",
    `    expect(api.${p.camel}.list).toHaveBeenCalledWith({ page: 1, limit: 20 });`,
    '  });',
    shape.form && spec.routes.create && required
      ? [
          '',
          "  it('say what is missing before asking the API', async () => {",
          api,
          `    renderScreen(${record}, { path: '/${p.kebab}/new' });`,
          "    await userEvent.click(screen.getByRole('button', { name: 'إضافة' }));",
          "    expect(screen.getAllByText('هذا الحقل مطلوب.').length).toBeGreaterThan(0);",
          `    expect(api.${p.camel}.create).not.toHaveBeenCalled();`,
          '  });',
        ]
      : null,
    text && spec.routes.update
      ? [
          '',
          "  it('save what is changed', async () => {",
          api,
          `    vi.mocked(api.${p.camel}.update).mockResolvedValue(row);`,
          `    renderScreen(${record}, { ${saved} });`,
          "    const [text] = await screen.findAllByDisplayValue('Sample one');",
          "    await userEvent.type(text!, ' changed');",
          "    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));",
          `    expect(api.${p.camel}.update).toHaveBeenCalledWith(`,
          "      'r1',",
          `      expect.objectContaining({ ${text.name}: 'Sample one changed' }),`,
          '    );',
          '  });',
        ]
      : null,
    spec.routes.export
      ? [
          '',
          "  it('export the list with the search it shows, not a page of it', async () => {",
          api,
          `    vi.mocked(api.${p.camel}.export).mockResolvedValue(new Blob(['x']));`,
          `    renderScreen(${list}${spec.search ? ", { path: '/', at: '/?search=one' }" : ''});`,
          "    await userEvent.click(await screen.findByRole('button', { name: 'تصدير' }));",
          "    await userEvent.click(screen.getByRole('button', { name: 'ملف Excel' }));",
          `    expect(api.${p.camel}.export).toHaveBeenCalledWith({ ${spec.search ? "search: 'one', " : ''}format: 'xlsx' });`,
          '  });',
        ]
      : null,
    '',
    "  it('show only what the person may do', async () => {",
    `    const permissions = ['${spec.permissions.view}'];`,
    `    const { unmount } = renderScreen(${list}, { permissions });`,
    "    await screen.findAllByRole('row');",
    "    expect(screen.queryByRole('link', { name: 'إضافة' })).not.toBeInTheDocument();",
    "    expect(screen.queryByRole('button', { name: /^حذف/ })).not.toBeInTheDocument();",
    spec.routes.export
      ? [
          "    expect(screen.queryByRole('button', { name: 'تصدير' })).not.toBeInTheDocument();",
          "    expect(screen.queryByRole('button', { name: 'استيراد' })).not.toBeInTheDocument();",
        ]
      : null,
    '    unmount();',
    shape.record
      ? [
          `    renderScreen(${record}, { ${saved}, permissions });`,
          label
            ? `    await screen.findByRole('heading', { level: 1, name: ${called} });`
            : "    await screen.findByRole('complementary');",
          text
            ? "    for (const field of screen.getAllByDisplayValue('Sample one')) expect(field).toBeDisabled();"
            : null,
          "    expect(screen.queryByRole('button', { name: 'حذف' })).not.toBeInTheDocument();",
        ]
      : null,
    '  });',
    '});',
  );
}

// ── Edits to the web app's own files ──────────────────────────────────────────

/** `helper`: the router has `records(path, list, record)`, which gives a list its three routes. */
export function webRoutes(spec: PageSpec, p: PageNames, helper: boolean): string {
  const page = (name: string) =>
    `page(() => import('@/features/${p.kebab}/${name}Page'), '${name}Page')`;
  if (!webShape(spec).record) return `  { path: '${p.kebab}', lazy: ${page(p.pascal)} },\n`;
  if (helper) return `  ...records('${p.kebab}', ${page(p.pascal)}, ${page(p.model)}),\n`;
  return lines(
    `  { path: '${p.kebab}', lazy: ${page(p.pascal)} },`,
    `  { path: '${p.kebab}/new', lazy: ${page(p.model)} },`,
    `  { path: '${p.kebab}/:id', lazy: ${page(p.model)} },`,
  );
}

export const webLink = (spec: PageSpec, p: PageNames) =>
  `  { to: '/${p.kebab}', key: '${p.camel}', icon: 'list', permission: '${spec.permissions.view}' },\n`;

export const webKey = (p: PageNames) => `  ${p.camel}: ['${p.kebab}'] as const,\n`;
