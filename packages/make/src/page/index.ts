import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseLabels, sheetLabels, withSheetLabels } from '../labels';
import { names } from '../names';
import { parseModels } from '../schema';
import { humanize } from '../render';
import { insertBefore, MakeError, requireAccounts, writeAll } from '../write';
import { describeResource, type OpenApi, type PageField } from './openapi';
import {
  apiClientGroup,
  apiClientImports,
  apiTypes,
  navEntry,
  sharedForm,
  sharedFormTest,
  stringsSection,
  typeNames,
  type PageNames,
} from './render-shared';
import { webKey, webLink, webList, webRecord, webRoutes, webShape, webTest } from './render-web';
import { panelForm, panelPage, panelRoute, panelTest } from './render-web-panel';
import {
  mobileFormHook,
  mobileFormScreen,
  mobileFormTest,
  mobileLink,
  mobileListHook,
  mobileListScreen,
  mobileScreens,
  mobileSlice,
  mobileStoreExport,
} from './render-mobile';

export { describeResource, type OpenApi, type PageField, type PageSpec } from './openapi';

/** The marker comments the monorepo starter carries where a page's code is added. */
export const PAGE_MARKERS = {
  types: 'rawasi:types',
  imports: 'rawasi:imports',
  endpoints: 'rawasi:endpoints',
  forms: 'rawasi:forms',
  nav: 'rawasi:nav',
  pages: 'rawasi:pages',
  routes: 'rawasi:routes',
  links: 'rawasi:links',
  keys: 'rawasi:keys',
  slices: 'rawasi:slices',
  screens: 'rawasi:screens',
} as const;

export interface MakePageOptions {
  /** The monorepo's root: the folder with `apps/` and `packages/`. */
  root: string;
  /** The module's resource: plural, kebab-case (`invoices`). */
  resource: string;
  singular?: string;
  /** The page's title in Arabic (default: the module's name in the permission catalog). */
  labelAr?: string;
  /** Labels in Arabic: `"number=رقم الفاتورة, status=الحالة, status.draft=مسودة"`. */
  labelsAr?: string;
}

export interface PageMade {
  /** Files written or changed, relative to the root. */
  written: string[];
  /** Strings left in English, to write in Arabic (`invoices.fields.number`). */
  untranslated: string[];
  /** Fields the page cannot show (objects, lists). */
  skipped: string[];
}

const FILES = {
  openapi: 'apps/api/openapi.json',
  schema: 'apps/api/prisma/schema.prisma',
  permissions: 'apps/api/src/common/permissions.ts',
  types: 'packages/api-types/src/index.ts',
  client: 'packages/api-client/src/endpoints.ts',
  clientPackage: 'packages/api-client/package.json',
  shared: 'packages/shared/src/index.ts',
  strings: 'packages/strings/src/ar.ts',
  english: 'packages/strings/src/en.ts',
  router: 'apps/web/src/app/router.tsx',
  menu: 'apps/web/src/layout/links.ts',
  keys: 'apps/web/src/api/keys.ts',
  store: 'apps/mobile/src/store/index.ts',
  layout: 'apps/mobile/src/app/_layout.tsx',
  more: 'apps/mobile/src/app/(tabs)/more.tsx',
} as const;
/** Where the menu's links were in a project made before `layout/links.ts`. */
const OLD_MENU = 'apps/web/src/layout/Sidebar.tsx';
/** What a record's own page is made of: a project made with 0.34 or older does not have it. */
const RECORD_PAGE = 'apps/web/src/components/records/RecordPage.tsx';

/** The module each id field points at, by its Prisma relation (`openedById` → `users`). */
export function refTargets(schema: string, model: string): Map<string, string> {
  const models = parseModels(schema);
  const table = new Map(models.map((m) => [m.name, m.table]));
  const out = new Map<string, string>();
  for (const f of models.find((m) => m.name === model)?.fields ?? []) {
    const relation = /@relation\(([^)]*)\)/.exec(f.attrs)?.[1];
    const ids = relation && /fields:\s*\[([^\]]+)\]/.exec(relation)?.[1];
    const target = table.get(f.type);
    if (!ids || !target) continue;
    for (const id of ids.split(',')) out.set(id.trim(), target.replace(/_/g, '-'));
  }
  return out;
}

/** The Arabic name the module's permission catalog entry gives it, if any. */
function catalogTitle(permissions: string, resource: string): string | undefined {
  const m = new RegExp(`resource: '${resource}',\\s*label: \\{ ar: '((?:[^'\\\\]|\\\\.)*)'`).exec(
    permissions,
  );
  return m?.[1]?.replace(/\\'/g, "'");
}

/**
 * Writes a module's screens into a monorepo made by `create-rawasi`, from the API's own
 * document (`apps/api/openapi.json`): the types and the client's routes, the form's logic (shared
 * by both apps, with a test), the Arabic words, the web pages (the list with its search, filters
 * and paging, and each record on a page of its own; their test) with their routes, menu link and
 * query key, and the phone's list and form screens with their hooks, slice, test and link under
 * «المزيد». A project with only one of the two apps gets that one's. Refuses to overwrite anything;
 * one missing marker leaves the project untouched.
 */
export async function makePage(o: MakePageOptions): Promise<PageMade> {
  const path = (f: string) => join(o.root, f);
  const read = (f: string) => readFileSync(path(f), 'utf8');
  // A project may have the web app, the phone app or both: the pages go into the ones it has.
  const web = existsSync(path('apps/web'));
  const mobile = existsSync(path('apps/mobile'));
  // A saved record shows its files when the project has attachments.
  const attachments = web && existsSync(path('apps/web/src/components/Attachments.tsx'));
  if (!web && !mobile)
    throw new MakeError(
      'make:page writes screens into apps/web or apps/mobile: this project has neither',
    );
  requireAccounts(path('apps/api'));
  const own = (f: string) =>
    f.startsWith('apps/web/') ? web : f.startsWith('apps/mobile/') ? mobile : true;
  const menu = !existsSync(path(FILES.menu)) && existsSync(path(OLD_MENU)) ? OLD_MENU : FILES.menu;
  for (const f of [...Object.values(FILES).filter((x) => x !== FILES.menu), menu])
    if (f !== FILES.schema && f !== FILES.permissions && own(f) && !existsSync(path(f)))
      throw new MakeError(
        `${f} not found: run this in a monorepo made by create-rawasi (and after pnpm api:types)`,
      );

  const base = names(o.resource, o.singular);
  const scope = (JSON.parse(read(FILES.clientPackage)) as { name: string }).name.replace(
    /\/api-client$/,
    '',
  );
  const p: PageNames = {
    kebab: base.kebab,
    camel: base.camel,
    pascal: base.pascal,
    model: base.model,
    modelCamel: base.modelCamel,
    scope,
  };
  const schema = existsSync(path(FILES.schema)) ? read(FILES.schema) : '';
  const spec = describeResource(
    JSON.parse(read(FILES.openapi)) as OpenApi,
    p.kebab,
    refTargets(schema, p.model),
  );
  const t = typeNames(p);

  const featureDir = `apps/web/src/features/${p.kebab}`;
  if (web && existsSync(path(featureDir))) throw new MakeError(`${featureDir} already exists`);
  if (mobile && existsSync(path(`apps/mobile/src/app/${p.kebab}`)))
    throw new MakeError(`apps/mobile/src/app/${p.kebab} already exists`);
  const client = read(FILES.client);
  if (new RegExp(`^\\s{4}${p.camel}: \\{`, 'm').test(client))
    throw new MakeError(`${FILES.client} already has ${p.camel}`);
  const types = read(FILES.types);
  for (const name of [t.row, t.create, t.update, t.query])
    if (new RegExp(`^export (type|interface) ${name}\\b`, 'm').test(types))
      throw new MakeError(`${FILES.types} already has ${name}: rename the page with --singular`);

  const permissions = existsSync(path(FILES.permissions)) ? read(FILES.permissions) : '';
  const title = o.labelAr ?? catalogTitle(permissions, p.kebab) ?? humanize(p.camel);
  // A filter of the list may be no field of the form (users' isActive): it is named all the same.
  const named: PageField[] = [
    ...spec.fields,
    ...spec.filters
      .filter((f) => !spec.fields.some((own) => own.name === f.name))
      .map((f) => ({ ...f, optional: true, nullable: false }) satisfies PageField),
  ];
  // What its files call the fields (`make:module --labels-ar`), unless said otherwise here; and
  // what is said here, its files call them too.
  const sheetFile = `apps/api/src/modules/${p.kebab}/${p.kebab}.sheet.ts`;
  const sheet = existsSync(path(sheetFile)) ? read(sheetFile) : undefined;
  const given = parseLabels(o.labelsAr);
  const keys = named.flatMap((f) => [f.name, ...(f.values ?? []).map((v) => `${f.name}.${v}`)]);
  const labels = new Map([...(sheet ? sheetLabels(sheet, keys) : []), ...given]);
  const relabelled = sheet && given.size > 0 ? withSheetLabels(sheet, given) : sheet;
  const untranslated = [
    ...named.filter((f) => !labels.has(f.name)).map((f) => `${p.camel}.fields.${f.name}`),
    ...named.flatMap((f) =>
      (f.values ?? [])
        .filter((v) => !labels.has(`${f.name}.${v}`))
        .map((v) => `${p.camel}.values.${f.name}.${v}`),
    ),
  ];
  const editable = spec.schemas.create !== undefined;

  const recordPages = web && existsSync(path(RECORD_PAGE));
  const recordFiles = () => ({
    [`${featureDir}/${p.pascal}Page.tsx`]: webList(spec, p),
    [`${featureDir}/${p.pascal}Page.test.tsx`]: webTest(spec, p, attachments),
    ...(webShape(spec).record && {
      [`${featureDir}/${p.model}Page.tsx`]: webRecord(spec, p, attachments),
    }),
  });
  const panelFiles = () => ({
    [`${featureDir}/${p.pascal}Page.tsx`]: panelPage(spec, p),
    [`${featureDir}/${p.pascal}Page.test.tsx`]: panelTest(spec, p, attachments),
    ...(editable && { [`${featureDir}/${p.model}Form.tsx`]: panelForm(spec, p, attachments) }),
  });

  // Every edit is prepared before anything is written.
  const edit = (file: string, ...steps: [marker: string, text: string][]) =>
    own(file)
      ? steps.reduce(
          (content, [marker, text]) => insertBefore(content, marker, text, file),
          read(file),
        )
      : '';
  const out: Record<string, string> = {
    [FILES.types]: edit(FILES.types, [PAGE_MARKERS.types, apiTypes(spec, p)]),
    [FILES.client]: edit(
      FILES.client,
      [PAGE_MARKERS.imports, apiClientImports(spec, p)],
      [PAGE_MARKERS.endpoints, apiClientGroup(spec, p)],
    ),
    [FILES.strings]: edit(
      FILES.strings,
      [PAGE_MARKERS.nav, navEntry(p, title)],
      [PAGE_MARKERS.pages, stringsSection({ ...spec, fields: named }, p, title, labels)],
    ),
    // A project made before the admin spoke English has the Arabic words alone.
    ...(existsSync(path(FILES.english)) && {
      [FILES.english]: edit(
        FILES.english,
        [PAGE_MARKERS.nav, navEntry(p, humanize(p.camel))],
        [PAGE_MARKERS.pages, stringsSection(spec, p, humanize(p.camel), new Map())],
      ),
    }),
    [FILES.router]: edit(FILES.router, [
      PAGE_MARKERS.routes,
      recordPages
        ? webRoutes(spec, p, /^const records = /m.test(read(FILES.router)))
        : panelRoute(p),
    ]),
    [menu]: edit(menu, [PAGE_MARKERS.links, webLink(spec, p)]),
    [FILES.keys]: edit(FILES.keys, [PAGE_MARKERS.keys, webKey(p)]),
    [FILES.store]: edit(FILES.store, [PAGE_MARKERS.slices, mobileStoreExport(p)]),
    [FILES.layout]: edit(FILES.layout, [
      PAGE_MARKERS.screens,
      editable ? mobileScreens(p) : mobileScreens(p).split('\n')[0]! + '\n',
    ]),
    [FILES.more]: edit(FILES.more, [PAGE_MARKERS.links, mobileLink(spec, p)]),
    ...(relabelled !== undefined && relabelled !== sheet ? { [sheetFile]: relabelled } : {}),
    ...(web && (recordPages ? recordFiles() : panelFiles())),
    [`apps/mobile/src/store/slices/${p.kebab}.slice.ts`]: mobileSlice(spec, p),
    [`apps/mobile/src/hooks/use${p.pascal}Data.ts`]: mobileListHook(spec, p),
    [`apps/mobile/src/app/${p.kebab}/index.tsx`]: mobileListScreen(spec, p),
  };
  if (editable) {
    Object.assign(out, {
      [FILES.shared]: edit(FILES.shared, [
        PAGE_MARKERS.forms,
        `export * from './forms/${p.kebab}';\n`,
      ]),
      [`packages/shared/src/forms/${p.kebab}.ts`]: sharedForm(spec, p),
      [`packages/shared/src/forms/${p.kebab}.test.ts`]: sharedFormTest(spec, p),
      [`apps/mobile/src/hooks/use${p.model}FormData.ts`]: mobileFormHook(spec, p),
      [`apps/mobile/src/hooks/use${p.model}FormData.test.tsx`]: mobileFormTest(spec, p),
      [`apps/mobile/src/app/${p.kebab}/form.tsx`]: mobileFormScreen(spec, p),
    });
  }
  for (const f of Object.keys(out)) if (!own(f)) delete out[f];
  await writeAll(o.root, out);
  return { written: Object.keys(out), untranslated, skipped: spec.skipped };
}
