import { humanize, lines } from '../render';
import type { PageField, PageSpec } from './openapi';
import { sampleBody, typeNames, type PageNames } from './render-shared';

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** A field of `r` as one line of text, the way people read it. */
function text(f: PageField, p: PageNames): string {
  const v = `r.${f.name}`;
  const opt = f.optional;
  switch (f.kind) {
    case 'money':
      return opt
        ? `${v} === null || ${v} === undefined ? '' : \`\${money(${v})} \${t('common.sar')}\``
        : `\`\${money(${v})} \${t('common.sar')}\``;
    case 'int':
      return opt ? `${v} === null || ${v} === undefined ? '' : String(${v})` : `String(${v})`;
    case 'boolean':
      return `\`\${t('${p.camel}.fields.${f.name}')}: \${${v} ? t('common.yes') : t('common.no')}\``;
    case 'date':
      return opt ? `${v} ? civilDate(${v}) : ''` : `civilDate(${v})`;
    case 'datetime':
      return opt ? `${v} ? instantDate(${v}) : ''` : `instantDate(${v})`;
    case 'mobile':
      return opt ? `${v} ? mobile(${v}) : ''` : `mobile(${v})`;
    case 'enum':
      return opt
        ? `${v} ? t(\`${p.camel}.values.${f.name}.\${${v}}\`) : ''`
        : `t(\`${p.camel}.values.${f.name}.\${${v}}\`)`;
    default:
      return opt ? `${v} ?? ''` : v;
  }
}

const helpersFor = (shown: PageField[]) =>
  [
    shown.some((f) => f.kind === 'date') ? 'civilDate' : null,
    shown.some((f) => f.kind === 'datetime') ? 'instantDate' : null,
    shown.some((f) => f.kind === 'mobile') ? 'mobile' : null,
    shown.some((f) => f.kind === 'money') ? 'money' : null,
  ].filter((x): x is string => x !== null);

/** The filter's values in the list's state: `all`, then the enum's values or yes/no. */
const filterValues = (spec: PageSpec) =>
  spec.filter
    ? spec.filter.kind === 'enum'
      ? ['all', ...spec.filter.values!]
      : ['all', 'yes', 'no']
    : [];

export function mobileSlice(spec: PageSpec, p: PageNames): string {
  const t = typeNames(p);
  const filter = spec.filter;
  const initial = [
    spec.search ? "search: ''" : null,
    filter ? `${filter.name}: 'all'` : null,
  ].filter(Boolean);
  return lines(
    `import type { ${t.row} } from '${p.scope}/api-types';`,
    "import { createPagedSlice } from '../paged';",
    '',
    `/** The ${humanize(p.camel).toLowerCase()} list's search and view. */`,
    initial.length
      ? [
          `export interface ${p.pascal}Filters {`,
          spec.search ? '  search: string;' : null,
          filter
            ? `  ${filter.name}: ${filterValues(spec)
                .map((v) => `'${v}'`)
                .join(' | ')};`
            : null,
          '}',
        ]
      : `export type ${p.pascal}Filters = Record<string, never>;`,
    '',
    `/** ${humanize(p.camel)}, as the list shows them. Made by \`rawasi make:page ${p.kebab}\`. */`,
    `export const use${p.pascal}Store = createPagedSlice<${t.row}, ${p.pascal}Filters>({ ${initial.join(', ')} });`,
    '',
    '/** After a change: the list reloads when it is next seen. */',
    `export const ${p.camel}Changed = () => use${p.pascal}Store.getState().markStale();`,
  );
}

export function mobileListHook(spec: PageSpec, p: PageNames): string {
  const filter = spec.filter;
  const create = spec.routes.create && spec.permissions.create;
  const update = spec.routes.update && spec.permissions.update;
  return lines(
    "import { router } from 'expo-router';",
    "import { api } from '@/services/api';",
    `import { PAGE_SIZE, use${p.pascal}Store, type ${p.pascal}Filters } from '@/store';`,
    "import { usePagedList } from './usePagedList';",
    create || update ? "import { useCan } from './useSession';" : null,
    '',
    `const fetchPage = (${spec.search || filter ? 'f' : '_'}: ${p.pascal}Filters, page: number) =>`,
    `  api.${p.camel}.list({`,
    spec.search ? '    search: f.search || undefined,' : null,
    filter
      ? filter.kind === 'enum'
        ? `    ${filter.name}: f.${filter.name} === 'all' ? undefined : f.${filter.name},`
        : `    ${filter.name}: f.${filter.name} === 'all' ? undefined : f.${filter.name} === 'yes',`
      : null,
    '    page,',
    '    limit: PAGE_SIZE,',
    '  });',
    '',
    `/** The ${humanize(p.camel).toLowerCase()} screen: the list, its search and view, and the way to add or change. */`,
    `export function use${p.pascal}Data() {`,
    `  const list = usePagedList(use${p.pascal}Store, fetchPage);`,
    create || update ? '  const { can } = useCan();' : null,
    '  return {',
    '    ...list,',
    spec.search
      ? '    setSearch: (search: string) => list.setFilters({ ...list.filters, search }),'
      : null,
    filter
      ? `    set${cap(filter.name)}: (${filter.name}: ${p.pascal}Filters['${filter.name}']) =>\n      list.setFilters({ ...list.filters, ${filter.name} }),`
      : null,
    `    canCreate: ${create ? `can('${create}')` : 'false'},`,
    `    canUpdate: ${update ? `can('${update}')` : 'false'},`,
    `    add: () => router.push('/${p.kebab}/form'),`,
    `    open: (id: string) => router.push({ pathname: '/${p.kebab}/form', params: { id } }),`,
    '  };',
    '}',
  );
}

export function mobileListScreen(spec: PageSpec, p: PageNames): string {
  const first = spec.label ?? spec.columns[0] ?? spec.fields[0];
  const others = (spec.label ? spec.columns : spec.columns.slice(1)).slice(0, 2);
  const shown = [first, ...others].filter((f): f is PageField => f !== undefined);
  const helpers = helpersFor(shown);
  const filter = spec.filter;
  const tabs = filterValues(spec);
  const filtered = [
    spec.search ? 'list.filters.search' : null,
    filter ? `list.filters.${filter.name} !== 'all'` : null,
  ].filter(Boolean);
  return lines(
    "import { Stack } from 'expo-router';",
    "import { useTranslation } from 'react-i18next';",
    helpers.length ? `import { ${helpers.join(', ')} } from '${p.scope}/shared';` : null,
    'import {',
    '  IconButton,',
    '  ListRow,',
    '  PagedList,',
    spec.search ? '  SearchBar,' : null,
    filter ? '  Segmented,' : null,
    '  Text,',
    "} from '@/components/common';",
    `import { use${p.pascal}Data } from '@/hooks/use${p.pascal}Data';`,
    '',
    filter ? `const TABS = [${tabs.map((v) => `'${v}'`).join(', ')}] as const;` : null,
    filter ? '' : null,
    `/** ${humanize(p.camel)}: the list, its search and view, 20 at a time. Made by \`rawasi make:page ${p.kebab}\`. */`,
    `export default function ${p.pascal}Screen() {`,
    '  const { t } = useTranslation();',
    `  const list = use${p.pascal}Data();`,
    '  return (',
    '    <>',
    '      <Stack.Screen',
    '        options={{',
    `          title: t('${p.camel}.title'),`,
    '          headerRight: list.canCreate',
    '            ? () => (',
    '                <IconButton icon="plus" label={t(\'common.add\')} onPress={list.add} color="brand" />',
    '              )',
    '            : undefined,',
    '        }}',
    '      />',
    '      <PagedList',
    '        items={list.items}',
    '        status={list.status}',
    '        error={list.error}',
    '        total={list.total}',
    '        keyOf={(r) => r.id}',
    '        renderItem={(r) => (',
    '          <ListRow',
    '            onPress={list.canUpdate ? () => list.open(r.id) : undefined}',
    `            accessibilityLabel={${text(shown[0]!, p)}}`,
    '          >',
    '            <Text weight="semibold" numberOfLines={1} start>',
    `              {${text(shown[0]!, p)}}`,
    '            </Text>',
    others.length
      ? [
          '            <Text variant="small" color="muted" numberOfLines={1} start>',
          `              {[${others.map((f) => text(f, p)).join(', ')}].filter(Boolean).join(' · ')}`,
          '            </Text>',
        ]
      : null,
    '          </ListRow>',
    '        )}',
    '        header={',
    '          <>',
    spec.search
      ? [
          '            <SearchBar',
          '              value={list.filters.search}',
          '              onSearch={list.setSearch}',
          "              placeholder={t('common.searchPlaceholder')}",
          '            />',
        ]
      : null,
    filter
      ? [
          '            <Segmented',
          `              label={t('${p.camel}.fields.${filter.name}')}`,
          `              value={list.filters.${filter.name}}`,
          '              options={TABS.map((s) => ({',
          '                value: s,',
          filter.kind === 'enum'
            ? `                label: s === 'all' ? t('common.all') : t(\`${p.camel}.values.${filter.name}.\${s}\`),`
            : `                label: s === 'all' ? t('common.all') : \`\${t('${p.camel}.fields.${filter.name}')}: \${t(\`common.\${s}\`)}\`,`,
          '              }))}',
          `              onChange={list.set${cap(filter.name)}}`,
          '            />',
        ]
      : null,
    '          </>',
    '        }',
    '        empty={{',
    filtered.length
      ? `          title: ${filtered.join(' || ')} ? t('common.noMatch') : t('common.empty'),`
      : "          title: t('common.empty'),",
    "          action: list.canCreate ? { title: t('common.add'), onPress: list.add } : undefined,",
    '        }}',
    '        onRefresh={() => void list.refresh()}',
    '        onMore={() => void list.loadMore()}',
    '        onRetry={() => void list.retry()}',
    '      />',
    '    </>',
    '  );',
    '}',
  );
}

export function mobileFormHook(spec: PageSpec, p: PageNames): string {
  const refs = spec.fields.filter((f) => f.kind === 'ref');
  const removable = spec.routes.remove && spec.permissions.remove;
  return lines(
    `import { ${refs.length ? 'useEffect, ' : ''}useState } from 'react';`,
    removable ? "import { Alert, Platform } from 'react-native';" : null,
    "import { router } from 'expo-router';",
    "import { useTranslation } from 'react-i18next';",
    refs.length ? `import type { LookupRow } from '${p.scope}/api-types';` : null,
    `import { ${refs.length ? 'pickLabel, ' : ''}${p.modelCamel}Body, ${p.modelCamel}Values, type ${p.model}Values } from '${p.scope}/shared';`,
    `import { useToast${refs.length ? ', type LookupOption' : ''} } from '@/components/common';`,
    "import { api } from '@/services/api';",
    `import { ${p.camel}Changed, use${p.pascal}Store } from '@/store';`,
    "import { errorMessage, fieldError } from '@/utils/errors';",
    removable ? "import { useCan } from './useSession';" : null,
    '',
    refs.length ? `type RefField = ${refs.map((f) => `'${f.name}'`).join(' | ')};` : null,
    refs.length ? '' : null,
    `/** A new ${humanize(p.modelCamel).toLowerCase()}, or one from the list being changed${removable ? ' or deleted' : ''}. Made by \`rawasi make:page ${p.kebab}\`. */`,
    `export function use${p.model}FormData(id?: string) {`,
    '  const { t } = useTranslation();',
    '  const toast = useToast();',
    removable ? '  const { can } = useCan();' : null,
    `  const existing = use${p.pascal}Store((s) => (id ? (s.items.find((x) => x.id === id) ?? null) : null));`,
    `  const [values, setValues] = useState<${p.model}Values>(() => ${p.modelCamel}Values(existing));`,
    '  const [checked, setChecked] = useState(false);',
    '  const [busy, setBusy] = useState(false);',
    '  const [error, setError] = useState<unknown>(null);',
    refs.length
      ? [
          "  // A picked record's name for its box; a saved one's is asked for once.",
          '  const [chosen, setChosen] = useState<Partial<Record<RefField, LookupOption>>>({});',
          refs.map((f) => [
            `  const saved${cap(f.name)} = existing?.${f.name};`,
            '  useEffect(() => {',
            `    if (!saved${cap(f.name)}) return;`,
            `    api.lookup('${f.ref!.resource}', { includeIds: saved${cap(f.name)}, limit: 1 }).then(`,
            '      (page) => {',
            '        const r = page.data[0];',
            `        if (r) setChosen((c) => ({ ...c, ${f.name}: { id: r.id, label: pickLabel(r, '${f.ref!.labelKey}') } }));`,
            '      },',
            '      () => undefined,',
            '    );',
            `  }, [saved${cap(f.name)}]);`,
          ]),
        ]
      : null,
    `  const { body, errors } = ${p.modelCamel}Body(values);`,
    `  const set = <K extends keyof ${p.model}Values>(field: K) => (value: ${p.model}Values[K]) =>`,
    '    setValues((v) => ({ ...v, [field]: value }));',
    '',
    '  const save = async () => {',
    '    setChecked(true);',
    '    if (!body) return;',
    '    setBusy(true);',
    '    setError(null);',
    '    try {',
    spec.routes.update && spec.routes.create
      ? [
          `      if (existing) await api.${p.camel}.update(existing.id, body);`,
          `      else await api.${p.camel}.create(body);`,
        ]
      : spec.routes.create
        ? `      await api.${p.camel}.create(body);`
        : `      if (existing) await api.${p.camel}.update(existing.id, body);`,
    `      ${p.camel}Changed();`,
    "      toast(existing ? t('common.saved') : t('common.created'));",
    '      router.back();',
    '    } catch (e) {',
    '      setError(e);',
    '      setBusy(false);',
    '    }',
    '  };',
    removable
      ? [
          '',
          '  const drop = async () => {',
          '    if (!existing) return;',
          '    setBusy(true);',
          '    try {',
          `      await api.${p.camel}.remove(existing.id);`,
          `      ${p.camel}Changed();`,
          "      toast(t('common.remove.done'));",
          '      router.back();',
          '    } catch (e) {',
          '      setError(e);',
          '      setBusy(false);',
          '    }',
          '  };',
          '  // The web build (a preview) has no native alert: it deletes at once.',
          '  const remove = () => {',
          "    if (Platform.OS === 'web') return void drop();",
          "    Alert.alert(t('common.remove.title'), t('common.remove.text'), [",
          "      { text: t('common.cancel'), style: 'cancel' },",
          "      { text: t('common.remove.confirm'), style: 'destructive', onPress: () => void drop() },",
          '    ]);',
          '  };',
        ]
      : null,
    '',
    '  return {',
    '    editing: existing !== null,',
    '    values,',
    '    set,',
    `    error: (field: keyof ${p.model}Values) => {`,
    '      const key = checked ? errors[field] : undefined;',
    '      return key ? t(key) : fieldError(error, field);',
    '    },',
    refs.length
      ? [
          '    chosen,',
          '    choose: (field: RefField, option: LookupOption) => {',
          '      setChosen((c) => ({ ...c, [field]: option }));',
          '      set(field)(option.id);',
          '    },',
          '    pickers: {',
          refs.map((f) => [
            `      ${f.name}: {`,
            '        load: (search: string, page: number) =>',
            `          api.lookup('${f.ref!.resource}', { search: search || undefined, page }),`,
            `        toOption: (r: LookupRow): LookupOption => ({ id: r.id, label: pickLabel(r, '${f.ref!.labelKey}') }),`,
            '      },',
          ]),
          '    },',
        ]
      : null,
    '    busy,',
    '    failure: error ? errorMessage(error) : null,',
    '    save,',
    removable
      ? [`    canRemove: existing !== null && can('${spec.permissions.remove}'),`, '    remove,']
      : null,
    '  };',
    '}',
  );
}

/** One field's control on the phone form. */
function mobileControl(f: PageField, p: PageNames): string[] {
  const label = `t('${p.camel}.fields.${f.name}')`;
  const base = [`label={${label}}`, `value={f.values.${f.name}}`, `error={f.error('${f.name}')}`];
  const field = (tag: string, extra: string[] = []) => [
    `      <${tag}`,
    ...[...base, ...extra].map((a) => `        ${a}`),
    '      />',
  ];
  switch (f.kind) {
    case 'boolean':
      return [
        '      <Toggle',
        `        label={${label}}`,
        `        value={f.values.${f.name}}`,
        `        onChange={f.set('${f.name}')}`,
        '      />',
      ];
    case 'money':
      return field('MoneyField', [`onChangeText={f.set('${f.name}')}`]);
    case 'date':
      return field('DateField', [`onChange={f.set('${f.name}')}`]);
    case 'enum':
      return [
        `      <FieldFrame label={${label}} error={f.error('${f.name}')}>`,
        '        <ChoiceChips',
        '          options={[',
        ...f.values!.map(
          (v) => `            { value: '${v}', label: t('${p.camel}.values.${f.name}.${v}') },`,
        ),
        '          ]}',
        `          value={f.values.${f.name} || null}`,
        `          onChange={f.set('${f.name}')}`,
        '        />',
        '      </FieldFrame>',
      ];
    case 'ref':
      return [
        '      <LookupPicker',
        `        label={${label}}`,
        "        placeholder={t('common.pick')}",
        "        searchPlaceholder={t('common.searchPlaceholder')}",
        `        value={f.chosen.${f.name} ?? null}`,
        `        onChange={(option) => f.choose('${f.name}', option)}`,
        `        load={f.pickers.${f.name}.load}`,
        `        toOption={f.pickers.${f.name}.toOption}`,
        `        error={f.error('${f.name}')}`,
        '      />',
      ];
    case 'text':
      return field('TextField', [`onChangeText={f.set('${f.name}')}`, 'multiline']);
    case 'int':
      return field('TextField', [`onChangeText={f.set('${f.name}')}`, 'keyboardType="number-pad"']);
    case 'mobile':
      return field('TextField', [
        `onChangeText={f.set('${f.name}')}`,
        'keyboardType="phone-pad"',
        'textContentType="telephoneNumber"',
      ]);
    case 'uuid':
      return field('TextField', [
        `onChangeText={f.set('${f.name}')}`,
        'autoCapitalize="none"',
        'autoCorrect={false}',
      ]);
    case 'datetime':
      return field('TextField', [
        `onChangeText={f.set('${f.name}')}`,
        'placeholder="2026-01-15T09:30"',
        'autoCapitalize="none"',
        'autoCorrect={false}',
      ]);
    default:
      return field('TextField', [`onChangeText={f.set('${f.name}')}`]);
  }
}

export function mobileFormScreen(spec: PageSpec, p: PageNames): string {
  const kinds = new Set(spec.fields.map((f) => f.kind));
  const removable = spec.routes.remove && spec.permissions.remove;
  const parts = [
    'Button',
    kinds.has('enum') ? 'ChoiceChips' : null,
    kinds.has('date') ? 'DateField' : null,
    kinds.has('enum') ? 'FieldFrame' : null,
    'FormError',
    kinds.has('ref') ? 'LookupPicker' : null,
    kinds.has('money') ? 'MoneyField' : null,
    'ScrollScreen',
    [...kinds].some((k) => ['string', 'text', 'int', 'mobile', 'uuid', 'datetime'].includes(k))
      ? 'TextField'
      : null,
    kinds.has('boolean') ? 'Toggle' : null,
  ].filter(Boolean);
  return lines(
    "import { Stack, useLocalSearchParams } from 'expo-router';",
    "import { useTranslation } from 'react-i18next';",
    `import { ${parts.join(', ')} } from '@/components/common';`,
    `import { use${p.model}FormData } from '@/hooks/use${p.model}FormData';`,
    '',
    `/** A new ${humanize(p.modelCamel).toLowerCase()}, or one being changed. Made by \`rawasi make:page ${p.kebab}\`. */`,
    `export default function ${p.model}FormScreen() {`,
    '  const { t } = useTranslation();',
    '  const { id } = useLocalSearchParams<{ id?: string }>();',
    `  const f = use${p.model}FormData(id);`,
    '  return (',
    '    <ScrollScreen>',
    '      <Stack.Screen',
    `        options={{ title: \`\${t('${p.camel}.title')} — \${f.editing ? t('common.edit') : t('common.add')}\` }}`,
    '      />',
    spec.fields.flatMap((f) => mobileControl(f, p)),
    '      <FormError message={f.failure} />',
    '      <Button',
    "        title={f.editing ? t('common.save') : t('common.add')}",
    '        onPress={() => void f.save()}',
    '        loading={f.busy}',
    '      />',
    removable
      ? [
          '      {f.canRemove ? (',
          '        <Button title={t(\'common.delete\')} variant="danger" onPress={f.remove} />',
          '      ) : null}',
        ]
      : null,
    '    </ScrollScreen>',
    '  );',
    '}',
  );
}

export function mobileFormTest(spec: PageSpec, p: PageNames): string {
  const t = typeNames(p);
  const missing = spec.fields.find((f) => !f.optional && f.kind !== 'boolean');
  const group = [
    spec.routes.create ? 'create: jest.fn()' : null,
    spec.routes.update ? 'update: jest.fn()' : null,
    spec.routes.remove ? 'remove: jest.fn()' : null,
  ].filter(Boolean);
  return lines(
    "import { beforeEach, describe, expect, it, jest } from '@jest/globals';",
    "import { act, renderHook } from '@testing-library/react-native';",
    `import type { ${t.row} } from '${p.scope}/api-types';`,
    "import { api } from '@/services/api';",
    `import { use${p.pascal}Store } from '@/store';`,
    `import { use${p.model}FormData } from './use${p.model}FormData';`,
    '',
    '// The signed-in person, as the session holds them: one object until it changes.',
    'const mockSignedIn = {',
    "  status: 'signed-in',",
    "  accessToken: 'a',",
    "  organizationId: 'o1',",
    "  user: { id: 'me', name: 'سارة', email: 'sara@example.com', permissions: [], isAdmin: true, organizations: [] },",
    '};',
    "jest.mock('@/services/api', () => ({",
    '  api: {',
    `    ${p.camel}: { ${group.join(', ')} },`,
    '    lookup: jest.fn(() => new Promise(() => undefined)),',
    '  },',
    '  session: { subscribe: () => () => undefined, get: () => mockSignedIn },',
    '}));',
    "jest.mock('expo-router', () => ({ router: { back: jest.fn() } }));",
    '',
    `const body = ${sampleBody(spec.fields)} as const;`,
    `const row = { id: 'r1', ...body, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' } as ${t.row};`,
    '',
    `describe('use${p.model}FormData', () => {`,
    '  beforeEach(() => {',
    `    use${p.pascal}Store`,
    '      .getState()',
    '      .setPage({ data: [row], meta: { total: 1, page: 1, limit: 20, totalPages: 1 } }, false);',
    '  });',
    '',
    spec.routes.update
      ? [
          "  it('saves a record as it came, and marks the list stale', async () => {",
          `    const update = api.${p.camel}.update as jest.MockedFunction<typeof api.${p.camel}.update>;`,
          '    update.mockResolvedValue(row);',
          `    const { result } = await renderHook(() => use${p.model}FormData('r1'));`,
          '    await act(() => result.current.save());',
          "    expect(update).toHaveBeenCalledWith('r1', body);",
          `    expect(use${p.pascal}Store.getState().stale).toBe(true);`,
          '  });',
        ]
      : [
          "  it('starts from what the record holds', async () => {",
          `    const { result } = await renderHook(() => use${p.model}FormData('r1'));`,
          '    expect(result.current.editing).toBe(true);',
          '  });',
        ],
    spec.routes.create && missing
      ? [
          '',
          "  it('says what is missing before asking the API', async () => {",
          `    const { result } = await renderHook(() => use${p.model}FormData());`,
          '    await act(() => result.current.save());',
          `    expect(result.current.error('${missing.name}')).toBe('هذا الحقل مطلوب.');`,
          `    expect(api.${p.camel}.create).not.toHaveBeenCalled();`,
          '  });',
        ]
      : null,
    '});',
  );
}

// ── Edits to the phone app's own files ────────────────────────────────────────

export const mobileScreens = (p: PageNames) =>
  lines(
    `            <Stack.Screen name="${p.kebab}/index" options={{ title: '' }} />`,
    `            <Stack.Screen name="${p.kebab}/form" options={{ presentation: 'modal', title: '' }} />`,
  );

export const mobileLink = (spec: PageSpec, p: PageNames) =>
  `    { href: '/${p.kebab}', label: t('${p.camel}.title'), icon: 'list', permission: '${spec.permissions.view}' },\n`;

export const mobileStoreExport = (p: PageNames) => `export * from './slices/${p.kebab}.slice';\n`;
