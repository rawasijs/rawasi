import { humanize, lines } from '../render';
import type { PageField, PageSpec } from './openapi';
import { sampleBody, typeNames, type PageNames } from './render-shared';

/** A table cell's content for a field of `row`, as people read it. */
function cell(f: PageField, p: PageNames): string {
  const v = `r.${f.name}`;
  const empty = f.optional;
  switch (f.kind) {
    case 'money':
      return empty
        ? `{${v} === null || ${v} === undefined ? '—' : \`\${money(${v})} \${t('common.sar')}\`}`
        : `{money(${v})} {t('common.sar')}`;
    case 'int':
      return `{${v} ?? '—'}`;
    case 'boolean':
      return `<Chip tone={${v} ? 'brand' : 'stone'}>{${v} ? t('common.yes') : t('common.no')}</Chip>`;
    case 'date':
      return `{civilDate(${v})}`;
    case 'datetime':
      return `{instantDate(${v})}`;
    case 'mobile':
      return `<bdi dir="ltr">{mobile(${v})}</bdi>`;
    case 'enum':
      return empty
        ? `{${v} ? <Chip>{t(\`${p.camel}.values.${f.name}.\${${v}}\`)}</Chip> : '—'}`
        : `<Chip>{t(\`${p.camel}.values.${f.name}.\${${v}}\`)}</Chip>`;
    default:
      return empty ? `{${v} || '—'}` : `{${v}}`;
  }
}

/** The formatting helpers the cells use. */
const cellHelpers = (shown: PageField[]) =>
  [
    shown.some((f) => f.kind === 'date') ? 'civilDate' : null,
    shown.some((f) => f.kind === 'datetime') ? 'instantDate' : null,
    shown.some((f) => f.kind === 'mobile') ? 'mobile' : null,
    shown.some((f) => f.kind === 'money') ? 'money' : null,
  ].filter((x): x is string => x !== null);

const tabsConst = (name: string) =>
  `${name.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toUpperCase()}_TABS`;

export function webPage(spec: PageSpec, p: PageNames): string {
  const t = typeNames(p);
  const first = spec.label ?? spec.columns[0] ?? spec.fields[0];
  const others = spec.label ? spec.columns : spec.columns.slice(1);
  const shown = [first, ...others].filter((f): f is PageField => f !== undefined);
  const helpers = cellHelpers(shown);
  const filter = spec.filter;
  const tabs = filter ? tabsConst(filter.name) : '';
  const usesChip = shown.some((f) => f.kind === 'boolean' || f.kind === 'enum');
  const width = Math.floor(84 / Math.max(shown.length, 1));
  const editable = spec.routes.update && spec.permissions.update;
  const removable = spec.routes.remove && spec.permissions.remove;
  const creatable = spec.routes.create && spec.permissions.create;
  // The list as a file, and records from one: the module has its sheet (GET …/export).
  const exports = spec.routes.export;
  const imports = exports && creatable;
  const reload = removable || imports;
  return lines(
    "import { useState } from 'react';",
    "import { useCan, useListState } from '@rawasi/react-hooks';",
    `import { keepPreviousData, ${removable ? 'useMutation, ' : ''}useQuery${reload ? ', useQueryClient' : ''} } from '@tanstack/react-query';`,
    "import { useTranslation } from 'react-i18next';",
    "import { useSearchParams } from 'react-router';",
    `import type { ${t.row} } from '${p.scope}/api-types';`,
    helpers.length ? `import { ${helpers.join(', ')} } from '${p.scope}/shared';` : null,
    "import { api } from '@/api/client';",
    "import { keys } from '@/api/keys';",
    `import { ${creatable ? 'Button, ' : ''}IconButton } from '@/components/Button';`,
    usesChip ? "import { Chip } from '@/components/Chip';" : null,
    removable ? "import { ConfirmDialog } from '@/components/Dialog';" : null,
    spec.search || filter
      ? `import { ${[filter ? 'FilterTabs' : null, spec.search ? 'SearchBox' : null].filter(Boolean).join(', ')} } from '@/components/Filters';`
      : null,
    "import { Card, PageHeader, TableBox, VisuallyHidden } from '@/components/Layout';",
    "import { Pagination } from '@/components/Pagination';",
    exports ? "import { ExportButton } from '@/components/sheets/ExportButton';" : null,
    imports ? "import { ImportButton } from '@/components/sheets/ImportButton';" : null,
    "import { EmptyState, ErrorState, Skeleton } from '@/components/States';",
    removable ? "import { useToast } from '@/components/useToast';" : null,
    spec.routes.create || spec.routes.update
      ? `import { ${p.model}Form } from './${p.model}Form';`
      : null,
    '',
    filter
      ? filter.kind === 'enum'
        ? `const ${tabs} = ['all', ${filter.values!.map((v) => `'${v}'`).join(', ')}] as const;`
        : `const ${tabs} = ['all', 'yes', 'no'] as const;`
      : null,
    filter ? `const FILTERS = ['${filter.name}'] as const;` : null,
    filter ? '' : null,
    `/** ${humanize(p.camel)}: the list (search, filter, 20 a page), and adding, changing and deleting. Made by \`rawasi make:page ${p.kebab}\`. */`,
    `export function ${p.pascal}Page() {`,
    '  const { t } = useTranslation();',
    '  const { can } = useCan();',
    removable ? '  const toast = useToast();' : null,
    reload ? '  const client = useQueryClient();' : null,
    '  const [params, setParams] = useSearchParams();',
    '  const list = useListState({',
    '    searchParams: params,',
    '    setSearchParams: (next) => setParams(next, { replace: true }),',
    filter ? '    filterKeys: FILTERS,' : null,
    '  });',
    filter
      ? `  const ${filter.name} = ${tabs}.find((s) => s === list.filters.${filter.name}?.[0]) ?? 'all';`
      : null,
    exports
      ? '  const filters = {'
      : ['  const query = {', '    page: list.page,', '    limit: list.limit,'],
    spec.search ? '    search: list.search || undefined,' : null,
    filter
      ? filter.kind === 'enum'
        ? `    ${filter.name}: ${filter.name} === 'all' ? undefined : ${filter.name},`
        : `    ${filter.name}: ${filter.name} === 'all' ? undefined : ${filter.name} === 'yes',`
      : null,
    '  };',
    exports ? '  const query = { page: list.page, limit: list.limit, ...filters };' : null,
    '  const q = useQuery({',
    `    queryKey: [...keys.${p.camel}, query],`,
    `    queryFn: () => api.${p.camel}.list(query),`,
    '    placeholderData: keepPreviousData,',
    '  });',
    spec.routes.create || spec.routes.update
      ? `  const [editing, setEditing] = useState<${t.row} | 'new' | null>(null);`
      : null,
    removable ? `  const [removing, setRemoving] = useState<${t.row} | null>(null);` : null,
    removable
      ? [
          '  const remove = useMutation({',
          `    mutationFn: (r: ${t.row}) => api.${p.camel}.remove(r.id),`,
          '    onSuccess: () => {',
          `      void client.invalidateQueries({ queryKey: keys.${p.camel} });`,
          "      toast(t('common.remove.done'));",
          '      setRemoving(null);',
          '    },',
          '  });',
        ]
      : null,
    '',
    '  return (',
    '    <>',
    '      <PageHeader',
    `        title={t('${p.camel}.title')}`,
    creatable || exports
      ? [
          '        actions={',
          exports ? '          <>' : null,
          exports
            ? [
                '            <ExportButton',
                `              name={t('${p.camel}.title')}`,
                `              download={(format) => api.${p.camel}.export({ ...filters, format })}`,
                '            />',
              ]
            : null,
          imports
            ? [
                '            <ImportButton',
                `              resource="${p.kebab}"`,
                `              name={t('${p.camel}.title')}`,
                `              onDone={() => void client.invalidateQueries({ queryKey: keys.${p.camel} })}`,
                '            />',
              ]
            : null,
          creatable
            ? [
                `          ${exports ? '{' : ''}can('${spec.permissions.create}') && (`,
                '            <Button icon="plus" onClick={() => setEditing(\'new\')}>',
                "              {t('common.add')}",
                '            </Button>',
                `          )${exports ? '}' : ''}`,
              ]
            : null,
          exports ? '          </>' : null,
          '        }',
        ]
      : null,
    '      />',
    spec.search || filter
      ? [
          '      <div className="flex flex-wrap items-center gap-3">',
          spec.search
            ? [
                '        <SearchBox',
                '          value={list.search}',
                '          onSearch={list.setSearch}',
                "          placeholder={t('common.searchPlaceholder')}",
                '        />',
              ]
            : null,
          filter
            ? [
                '        <FilterTabs',
                `          label={t('${p.camel}.fields.${filter.name}')}`,
                `          value={${filter.name}}`,
                `          options={${tabs}.map((s) => ({`,
                '            value: s,',
                filter.kind === 'enum'
                  ? `            label: s === 'all' ? t('common.all') : t(\`${p.camel}.values.${filter.name}.\${s}\`),`
                  : `            label: s === 'all' ? t('common.all') : \`\${t('${p.camel}.fields.${filter.name}')}: \${t(\`common.\${s}\`)}\`,`,
                '          }))}',
                `          onChange={(s) => list.setFilter('${filter.name}', s === 'all' ? undefined : s)}`,
                '        />',
              ]
            : null,
          '      </div>',
        ]
      : null,
    '      <div className="flex flex-wrap items-start gap-4">',
    `        <Card className="min-w-0 flex-[999_1_560px] overflow-hidden" aria-label={t('${p.camel}.title')}>`,
    '          {q.isPending ? (',
    '            <Skeleton rows={6} />',
    '          ) : q.isError ? (',
    '            <ErrorState error={q.error} onRetry={() => void q.refetch()} />',
    '          ) : q.data.data.length === 0 ? (',
    '            <EmptyState>',
    "              {list.activeFilterCount ? t('common.noMatch') : t('common.empty')}",
    '            </EmptyState>',
    '          ) : (',
    '            <>',
    '              <TableBox>',
    `                <table className="t min-w-[${Math.max(480, shown.length * 150)}px]">`,
    '                  <thead>',
    '                    <tr>',
    shown.map((f) => [
      `                      <th scope="col" style={{ width: '${width}%' }}>`,
      `                        {t('${p.camel}.fields.${f.name}')}`,
      '                      </th>',
    ]),
    '                      <th scope="col" style={{ width: \'16%\' }}>',
    "                        <VisuallyHidden>{t('common.edit')}</VisuallyHidden>",
    '                      </th>',
    '                    </tr>',
    '                  </thead>',
    '                  <tbody>',
    '                    {q.data.data.map((r) => (',
    '                      <tr key={r.id}>',
    `                        <th scope="row" className="font-semibold">`,
    `                          ${cell(shown[0]!, p)}`,
    '                        </th>',
    others.map((f) => [
      `                        <td${['money', 'int'].includes(f.kind) ? ' className="num"' : ''}>`,
      `                          ${cell(f, p)}`,
      '                        </td>',
    ]),
    '                        <td>',
    '                          <span className="flex justify-end gap-1.5">',
    editable
      ? [
          `                            {can('${spec.permissions.update}') && (`,
          '                              <IconButton',
          '                                icon="edit"',
          "                                label={t('common.edit')}",
          '                                onClick={() => setEditing(r)}',
          '                              />',
          '                            )}',
        ]
      : null,
    removable
      ? [
          `                            {can('${spec.permissions.remove}') && (`,
          '                              <IconButton',
          '                                icon="trash"',
          '                                tone="danger"',
          "                                label={t('common.delete')}",
          '                                onClick={() => {',
          '                                  remove.reset();',
          '                                  setRemoving(r);',
          '                                }}',
          '                              />',
          '                            )}',
        ]
      : null,
    '                          </span>',
    '                        </td>',
    '                      </tr>',
    '                    ))}',
    '                  </tbody>',
    '                </table>',
    '              </TableBox>',
    '              <Pagination',
    '                page={list.page}',
    '                limit={list.limit}',
    '                total={q.data.meta.total}',
    '                onPage={list.setPage}',
    '              />',
    '            </>',
    '          )}',
    '        </Card>',
    spec.routes.create || spec.routes.update
      ? [
          '        {editing && (',
          `          <${p.model}Form`,
          "            key={editing === 'new' ? 'new' : editing.id}",
          "            row={editing === 'new' ? undefined : editing}",
          '            onClose={() => setEditing(null)}',
          '          />',
          '        )}',
        ]
      : null,
    '      </div>',
    removable
      ? [
          '      <ConfirmDialog',
          '        open={removing !== null}',
          "        title={t('common.remove.title')}",
          "        text={t('common.remove.text')}",
          "        confirm={t('common.remove.confirm')}",
          '        busy={remove.isPending}',
          '        error={remove.error}',
          '        onConfirm={() => removing && remove.mutate(removing)}',
          '        onClose={() => setRemoving(null)}',
          '      />',
        ]
      : null,
    '    </>',
    '  );',
    '}',
  );
}

/** The control for one field of the form. */
function control(f: PageField, p: PageNames): string[] {
  const label = `t('${p.camel}.fields.${f.name}')`;
  const field = (inner: string[]) => [
    `      <Field label={${label}} error={error('${f.name}')}>`,
    '        {(props) => (',
    ...inner.map((l) => `          ${l}`),
    '        )}',
    '      </Field>',
  ];
  const value = `values.${f.name}`;
  const change = `onChange={(e) => set('${f.name}', e.target.value)}`;
  switch (f.kind) {
    case 'boolean':
      return [
        '      <label className="flex items-center gap-2.5">',
        '        <input',
        '          type="checkbox"',
        '          className="size-4 accent-brand"',
        `          checked={${value}}`,
        `          onChange={(e) => set('${f.name}', e.target.checked)}`,
        '        />',
        `        <span className="font-medium">{${label}}</span>`,
        '      </label>',
      ];
    case 'text':
      return field([`<Textarea {...props} value={${value}} ${change} />`]);
    case 'money':
      return field([
        `<MoneyInput {...props} currency={t('common.sar')} value={${value}} ${change} />`,
      ]);
    case 'int':
      return field([
        `<Input {...props} inputMode="numeric" dir="ltr" className="text-end" value={${value}} ${change} />`,
      ]);
    case 'mobile':
      return field([
        `<Input {...props} type="tel" dir="ltr" className="text-end" value={${value}} ${change} />`,
      ]);
    case 'uuid':
      return field([
        `<Input {...props} dir="ltr" className="text-end" value={${value}} ${change} />`,
      ]);
    case 'date':
      return field([`<Input {...props} type="date" dir="ltr" value={${value}} ${change} />`]);
    case 'datetime':
      return field([
        `<Input {...props} type="datetime-local" dir="ltr" value={${value}} ${change} />`,
      ]);
    case 'enum':
      return field([
        `<Select {...props} value={${value}} ${change}>`,
        '  <option value="">{t(\'common.pick\')}</option>',
        ...f.values!.map(
          (v) => `  <option value="${v}">{t('${p.camel}.values.${f.name}.${v}')}</option>`,
        ),
        '</Select>',
      ]);
    case 'ref':
      return [
        '      <Combobox<LookupRow>',
        `        label={${label}}`,
        `        value={${value} || null}`,
        `        valueLabel={chosen.${f.name} ?? ${f.name}Label.data}`,
        "        placeholder={t('common.pick')}",
        "        searchPlaceholder={t('common.searchPlaceholder')}",
        '        onChange={(r) => {',
        `          set('${f.name}', r.id);`,
        `          setChosen((c) => ({ ...c, ${f.name}: pickLabel(r, '${f.ref!.labelKey}') }));`,
        '        }}',
        `        fetchPage={(q) => api.lookup('${f.ref!.resource}', { ...q, includeIds: q.includeIds?.join(',') })}`,
        '        getId={(r) => r.id}',
        `        render={(r) => ({ primary: pickLabel(r, '${f.ref!.labelKey}') })}`,
        `        error={error('${f.name}')}`,
        '      />',
      ];
    default:
      return field([`<Input {...props} value={${value}} ${change} />`]);
  }
}

/**
 * The form. `attachments`: the project has them (components/Attachments.tsx), and a saved
 * record's form shows its files under the fields.
 */
export function webForm(spec: PageSpec, p: PageNames, attachments = false): string {
  const t = typeNames(p);
  const refs = spec.fields.filter((f) => f.kind === 'ref');
  const kinds = new Set(spec.fields.map((f) => f.kind));
  const fieldParts = [
    kinds.has('string') ||
    kinds.has('int') ||
    kinds.has('mobile') ||
    kinds.has('uuid') ||
    kinds.has('date') ||
    kinds.has('datetime') ||
    kinds.has('text') ||
    kinds.has('money') ||
    kinds.has('enum')
      ? 'Field'
      : null,
    kinds.has('string') ||
    kinds.has('int') ||
    kinds.has('mobile') ||
    kinds.has('uuid') ||
    kinds.has('date') ||
    kinds.has('datetime')
      ? 'Input'
      : null,
    kinds.has('money') ? 'MoneyInput' : null,
    kinds.has('enum') ? 'Select' : null,
    kinds.has('text') ? 'Textarea' : null,
  ].filter(Boolean);
  const write = spec.routes.update && spec.routes.create;
  return lines(
    "import { useState } from 'react';",
    `import { useMutation, ${refs.length ? 'useQuery, ' : ''}useQueryClient } from '@tanstack/react-query';`,
    "import { useTranslation } from 'react-i18next';",
    `import type { ${t.create}, ${refs.length ? 'LookupRow, ' : ''}${t.row} } from '${p.scope}/api-types';`,
    `import { ${refs.length ? 'pickLabel, ' : ''}${p.modelCamel}Body, ${p.modelCamel}Values, type ${p.model}Values } from '${p.scope}/shared';`,
    "import { api } from '@/api/client';",
    "import { keys } from '@/api/keys';",
    "import { Button } from '@/components/Button';",
    refs.length ? "import { Combobox } from '@/components/Combobox';" : null,
    fieldParts.length ? `import { ${fieldParts.join(', ')} } from '@/components/Field';` : null,
    attachments ? "import { Attachments } from '@/components/Attachments';" : null,
    "import { Panel } from '@/components/Panel';",
    "import { FormError } from '@/components/States';",
    "import { useToast } from '@/components/useToast';",
    "import { fieldError } from '@/lib/errors';",
    '',
    `/** A new ${humanize(p.modelCamel).toLowerCase()}, or one being changed. Made by \`rawasi make:page ${p.kebab}\`. */`,
    `export function ${p.model}Form({ row, onClose }: { row?: ${t.row}; onClose: () => void }) {`,
    '  const { t } = useTranslation();',
    '  const toast = useToast();',
    '  const client = useQueryClient();',
    `  const [values, setValues] = useState<${p.model}Values>(() => ${p.modelCamel}Values(row));`,
    '  const [checked, setChecked] = useState(false);',
    `  const { body, errors } = ${p.modelCamel}Body(values);`,
    `  const set = <K extends keyof ${p.model}Values>(field: K, value: ${p.model}Values[K]) =>`,
    '    setValues((v) => ({ ...v, [field]: value }));',
    refs.length
      ? [
          "  // A picked record's name, for the picker's closed box; a saved one's is asked for once.",
          '  const [chosen, setChosen] = useState<Record<string, string>>({});',
          refs.map((f) => [
            `  const ${f.name}Label = useQuery({`,
            `    queryKey: ['${f.ref!.resource}', 'lookup', row?.${f.name}],`,
            '    queryFn: async () => {',
            `      const page = await api.lookup('${f.ref!.resource}', { includeIds: row?.${f.name} ?? '', limit: 1 });`,
            `      return page.data[0] ? pickLabel(page.data[0], '${f.ref!.labelKey}') : '';`,
            '    },',
            `    enabled: Boolean(row?.${f.name}),`,
            '    staleTime: Infinity,',
            '  });',
          ]),
        ]
      : null,
    '  const save = useMutation({',
    write
      ? `    mutationFn: (b: ${t.create}) => (row ? api.${p.camel}.update(row.id, b) : api.${p.camel}.create(b)),`
      : spec.routes.create
        ? `    mutationFn: (b: ${t.create}) => api.${p.camel}.create(b),`
        : `    mutationFn: (b: ${t.create}) => api.${p.camel}.update(row!.id, b),`,
    '    onSuccess: () => {',
    `      void client.invalidateQueries({ queryKey: keys.${p.camel} });`,
    "      toast(row ? t('common.saved') : t('common.created'));",
    '      onClose();',
    '    },',
    '  });',
    `  const error = (field: keyof ${p.model}Values) => {`,
    '    const key = checked ? errors[field] : undefined;',
    '    return key ? t(key) : fieldError(save.error, field);',
    '  };',
    '',
    '  return (',
    '    <Panel',
    `      title={\`\${t('${p.camel}.title')} — \${row ? t('common.edit') : t('common.add')}\`}`,
    '      onClose={onClose}',
    '    >',
    '      <form',
    '        noValidate',
    '        className="flex flex-col gap-3.5"',
    '        onSubmit={(e) => {',
    '          e.preventDefault();',
    '          setChecked(true);',
    '          if (body) save.mutate(body);',
    '        }}',
    '      >',
    spec.fields.flatMap((f) => control(f, p).map((l) => `  ${l}`)),
    '        <FormError error={save.error} />',
    '        <Button type="submit" busy={save.isPending}>',
    "          {row ? t('common.save') : t('common.add')}",
    '        </Button>',
    '      </form>',
    attachments ? `      {row && <Attachments entityType="${p.kebab}" entityId={row.id} />}` : null,
    '    </Panel>',
    '  );',
    '}',
  );
}

export function webTest(spec: PageSpec, p: PageNames, attachments = false): string {
  const t = typeNames(p);
  const required = spec.fields.some((f) => !f.optional && f.kind !== 'boolean');
  const group = [
    'list: vi.fn()',
    spec.routes.create ? 'create: vi.fn()' : null,
    spec.routes.update ? 'update: vi.fn()' : null,
    spec.routes.remove ? 'remove: vi.fn()' : null,
    spec.routes.export ? 'export: vi.fn()' : null,
  ].filter(Boolean);
  const first = spec.label;
  return lines(
    "import { screen, within } from '@testing-library/react';",
    "import userEvent from '@testing-library/user-event';",
    "import { beforeEach, describe, expect, it, vi } from 'vitest';",
    `import type { ${t.row} } from '${p.scope}/api-types';`,
    "import type * as Client from '@/api/client';",
    "import { renderScreen } from '@/test/render';",
    `import { ${p.pascal}Page } from './${p.pascal}Page';`,
    '',
    "vi.mock('@/api/client', async (original) => ({",
    '  ...(await original<typeof Client>()),',
    `  api: { ${p.camel}: { ${group.join(', ')} }, lookup: vi.fn()${attachments ? ', attachments: { list: vi.fn().mockResolvedValue([]) }' : ''} },`,
    '}));',
    '',
    `const row = { id: 'r1', ...(${sampleBody(spec.fields)} as const), createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' } as ${t.row};`,
    '',
    `describe('${p.pascal}Page', () => {`,
    '  beforeEach(async () => {',
    "    const { api } = await import('@/api/client');",
    `    vi.mocked(api.${p.camel}.list).mockResolvedValue({`,
    '      data: [row],',
    '      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },',
    '    });',
    '  });',
    '',
    "  it('lists the API’s rows, 20 a page', async () => {",
    "    const { api } = await import('@/api/client');",
    `    renderScreen(<${p.pascal}Page />);`,
    first
      ? `    expect(await screen.findByRole('rowheader', { name: ${first.kind === 'mobile' ? "'055 123 4567'" : "'Sample one'"} })).toBeInTheDocument();`
      : "    expect(await screen.findAllByRole('row')).toHaveLength(2);",
    `    expect(api.${p.camel}.list).toHaveBeenCalledWith({ page: 1, limit: 20 });`,
    '  });',
    spec.routes.create && required
      ? [
          '',
          "  it('says what is missing before asking the API', async () => {",
          "    const { api } = await import('@/api/client');",
          `    renderScreen(<${p.pascal}Page />);`,
          "    await userEvent.click(await screen.findByRole('button', { name: 'إضافة' }));",
          "    const form = screen.getByRole('complementary');",
          "    await userEvent.click(within(form).getByRole('button', { name: 'إضافة' }));",
          "    expect(within(form).getAllByText('هذا الحقل مطلوب.').length).toBeGreaterThan(0);",
          `    expect(api.${p.camel}.create).not.toHaveBeenCalled();`,
          '  });',
        ]
      : null,
    '',
    spec.routes.export
      ? [
          "  it('exports the list with the search it shows, not a page of it', async () => {",
          "    const { api } = await import('@/api/client');",
          `    vi.mocked(api.${p.camel}.export).mockResolvedValue(new Blob(['x']));`,
          `    renderScreen(<${p.pascal}Page />${spec.search ? ", { path: '/', at: '/?search=one' }" : ''});`,
          "    await userEvent.click(await screen.findByRole('button', { name: 'تصدير' }));",
          "    await userEvent.click(screen.getByRole('button', { name: 'ملف Excel' }));",
          `    expect(api.${p.camel}.export).toHaveBeenCalledWith({ ${spec.search ? "search: 'one', " : ''}format: 'xlsx' });`,
          '  });',
          '',
        ]
      : null,
    "  it('shows only what the person may do', async () => {",
    `    renderScreen(<${p.pascal}Page />, { permissions: ['${spec.permissions.view}'] });`,
    "    await screen.findAllByRole('row');",
    "    expect(screen.queryByRole('button', { name: 'إضافة' })).not.toBeInTheDocument();",
    "    expect(screen.queryByRole('button', { name: 'تعديل' })).not.toBeInTheDocument();",
    "    expect(screen.queryByRole('button', { name: 'حذف' })).not.toBeInTheDocument();",
    spec.routes.export
      ? [
          "    expect(screen.queryByRole('button', { name: 'تصدير' })).not.toBeInTheDocument();",
          "    expect(screen.queryByRole('button', { name: 'استيراد' })).not.toBeInTheDocument();",
        ]
      : null,
    '  });',
    '});',
  );
}

// ── Edits to the web app's own files ──────────────────────────────────────────

export const webRoute = (p: PageNames) =>
  `  { path: '${p.kebab}', lazy: page(() => import('@/features/${p.kebab}/${p.pascal}Page'), '${p.pascal}Page') },\n`;

export const webLink = (spec: PageSpec, p: PageNames) =>
  `  { to: '/${p.kebab}', key: '${p.camel}', icon: 'list', permission: '${spec.permissions.view}' },\n`;

export const webKey = (p: PageNames) => `  ${p.camel}: ['${p.kebab}'] as const,\n`;
