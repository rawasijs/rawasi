import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import {
  cutOpenApi,
  cutTypes,
  documentEdits,
  FEATURE_NAMES,
  FEATURES,
  FeatureMarkerError,
  matchPaths,
  settleFeatures,
  type OpenApiDocument,
} from '../features';

const STARTER = resolve(__dirname, '../../../../templates/monorepo');

const dirs: string[] = [];
afterAll(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});
const tmp = () => {
  const d = mkdtempSync(join(tmpdir(), 'features-'));
  dirs.push(d);
  return d;
};

describe('settleFeatures', () => {
  const text = [
    "import { a } from './a';",
    '// rawasi:feature billing',
    "import { b } from './b';",
    '// rawasi:end billing',
    '',
    'const x = 1;',
    '',
    '// rawasi:feature cms',
    'const c = 2;',
    '// rawasi:end cms',
    '',
    'export { a };',
    '',
  ].join('\n');

  it('keeps a chosen block without its markers, and drops the others whole', () => {
    expect(settleFeatures(text, (n) => n === 'billing')).toBe(
      [
        "import { a } from './a';",
        "import { b } from './b';",
        '',
        'const x = 1;',
        '',
        'export { a };',
        '',
      ].join('\n'),
    );
    expect(settleFeatures(text, () => true)).toBe(
      [
        "import { a } from './a';",
        "import { b } from './b';",
        '',
        'const x = 1;',
        '',
        'const c = 2;',
        '',
        'export { a };',
        '',
      ].join('\n'),
    );
  });

  it('keeps a block naming several features while any of them is kept', () => {
    const shared = [
      '// rawasi:feature billing|cms',
      'const shared = 1;',
      '// rawasi:end billing|cms',
      '',
    ].join('\n');
    expect(settleFeatures(shared, (n) => n === 'cms')).toBe('const shared = 1;\n');
    expect(settleFeatures(shared, () => false)).toBe('');
  });

  it('reads markers in any comment: #, <!-- -->, {/* */}', () => {
    const doc = ['a', '<!-- rawasi:feature cms -->', 'b', '<!-- rawasi:end cms -->', 'c'].join(
      '\n',
    );
    expect(settleFeatures(doc, () => false)).toBe('a\nc');
    const env = ['# rawasi:feature billing', 'PAYMENT_DRIVER=none', '# rawasi:end billing', 'X=1'];
    expect(settleFeatures(env.join('\n'), () => false)).toBe('X=1');
    const jsx = [
      '<div>',
      '  {/* rawasi:feature cms */}',
      '  <Site />',
      '  {/* rawasi:end cms */}',
      '</div>',
    ];
    expect(settleFeatures(jsx.join('\n'), () => true)).toBe('<div>\n  <Site />\n</div>');
  });

  it('leaves one blank line where a removal left two, and one newline at the end', () => {
    expect(
      settleFeatures('a\n\n// rawasi:feature cms\nb\n// rawasi:end cms\n\nc\n', () => false),
    ).toBe('a\n\nc\n');
    expect(settleFeatures('a\n\n// rawasi:feature cms\nb\n// rawasi:end cms\n', () => false)).toBe(
      'a\n',
    );
  });

  it('says nothing about a file with no marker, and refuses broken markers', () => {
    expect(
      settleFeatures('a\n// rawasi:endpoints — not a feature marker\n', () => true),
    ).toBeUndefined();
    const bad = (t: string) => () => settleFeatures(t, () => true, 'x.ts');
    expect(bad('// rawasi:feature cms\na')).toThrow(/never ends/);
    expect(bad('a\n// rawasi:end cms')).toThrow(/without its start/);
    expect(bad('// rawasi:feature cms\n// rawasi:end billing')).toThrow(FeatureMarkerError);
    expect(bad('// rawasi:feature cms\n// rawasi:feature billing\n// rawasi:end cms')).toThrow(
      /end cms while billing \(line 2\) is open/,
    );
    expect(bad('// rawasi:feature cms\n// rawasi:feature billing\n// rawasi:end billing')).toThrow(
      /x\.ts:1: rawasi:feature cms never ends/,
    );
  });

  it('settles a block inside another: its lines stay only while both features do', () => {
    const text = [
      'a',
      '// rawasi:feature accounts',
      'b',
      '// rawasi:feature organizations',
      'c',
      '// rawasi:end organizations',
      'd',
      '// rawasi:end accounts',
      'e',
    ].join('\n');
    const keeping = (...names: string[]) => settleFeatures(text, (n) => names.includes(n));
    expect(keeping('accounts', 'organizations')).toBe('a\nb\nc\nd\ne');
    expect(keeping('accounts')).toBe('a\nb\nd\ne');
    expect(keeping('organizations')).toBe('a\ne');
    expect(keeping()).toBe('a\ne');
  });
});

describe('matchPaths', () => {
  it('finds a path, and a folder’s entries by a part of their name', () => {
    const root = tmp();
    mkdirSync(join(root, 'm/2026_a_cms_x'), { recursive: true });
    mkdirSync(join(root, 'm/2026_b_users'));
    writeFileSync(join(root, 'cms-a.ts'), '');
    expect(matchPaths(root, 'm/*_cms_')).toEqual(['m/2026_a_cms_x']);
    expect(matchPaths(root, 'cms-*')).toEqual(['cms-a.ts']);
    expect(matchPaths(root, 'm/2026_b_users')).toEqual(['m/2026_b_users']);
    expect(matchPaths(root, 'gone')).toEqual([]);
    expect(matchPaths(root, 'nowhere/*_x')).toEqual([]);
  });

  it('takes more than one star, the name going on past the last', () => {
    const root = tmp();
    mkdirSync(join(root, 'm/1_invitations'), { recursive: true });
    mkdirSync(join(root, 'm/2_invitations_organization'));
    mkdirSync(join(root, 'm/3_team_members'));
    mkdirSync(join(root, 'm/4_teams'));
    expect(matchPaths(root, 'm/*_invitations*').sort()).toEqual([
      'm/1_invitations',
      'm/2_invitations_organization',
    ]);
    expect(matchPaths(root, 'm/*_organization*')).toEqual(['m/2_invitations_organization']);
    expect(matchPaths(root, 'm/*_teams')).toEqual(['m/4_teams']);
  });
});

describe('cutOpenApi', () => {
  const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
  const op = (id: string, schema: string) => ({
    get: {
      operationId: id,
      responses: { 200: { content: { 'application/json': { schema: ref(schema) } } } },
    },
  });
  const doc: OpenApiDocument = {
    openapi: '3.0.0',
    paths: {
      '/api/v1/a': op('A_get', 'A'),
      '/api/v1/b': op('B_get', 'B'),
      '/api/v1/b/{id}': op('B_one', 'Both'),
      '/api/v1/bx': op('Bx_get', 'Both'),
    },
    components: {
      securitySchemes: { bearer: { type: 'http' } },
      schemas: {
        A: { type: 'object' },
        B: { type: 'object', properties: { e: ref('E'), only: ref('OnlyB') } },
        OnlyB: { type: 'string' },
        Both: { type: 'object' },
        Unused: { type: 'object', properties: { e: ref('E') } },
        E: { type: 'string' },
      },
    },
  };

  it('takes out the routes, their operations and the schemas nothing else uses', () => {
    const cut = cutOpenApi(doc, ['/api/v1/b']);
    expect(Object.keys(cut.document.paths)).toEqual(['/api/v1/a', '/api/v1/bx']);
    expect(cut.paths).toEqual(['/api/v1/b', '/api/v1/b/{id}']);
    expect(cut.operations).toEqual(['B_get', 'B_one']);
    // Both is still used, Unused never was a route's and keeps what it points at.
    expect(cut.schemas).toEqual(['B', 'OnlyB']);
    expect(Object.keys(cut.document.components!.schemas!)).toEqual(['A', 'Both', 'Unused', 'E']);
    expect(cut.document.components!.securitySchemes).toEqual({ bearer: { type: 'http' } });
    expect(Object.keys(doc.paths)).toHaveLength(4);
  });

  it('changes nothing for routes it does not have', () => {
    const cut = cutOpenApi(doc, ['/api/v1/z']);
    expect(cut.document).toEqual(doc);
    expect(cut.schemas).toEqual([]);
  });

  it('takes out properties and a security scheme, and the schemas only they reached', () => {
    const withMore: OpenApiDocument = {
      ...doc,
      paths: {
        ...doc.paths,
        '/api/v1/me': {
          get: {
            operationId: 'Me',
            security: [{ bearer: [], org: [] }],
            responses: { 200: { content: { 'application/json': { schema: ref('Me') } } } },
          },
        },
        '/api/v1/open': { get: { operationId: 'Open', security: [{ org: [] }], responses: {} } },
      },
      components: {
        securitySchemes: { bearer: { type: 'http' }, org: { type: 'apiKey' } },
        schemas: {
          ...doc.components!.schemas,
          Me: {
            type: 'object',
            properties: { id: { type: 'string' }, orgs: { type: 'array', items: ref('Org') } },
            required: ['id', 'orgs'],
          },
          Org: { type: 'object' },
        },
      },
    };
    const cut = cutOpenApi(withMore, [], {
      securitySchemes: ['org'],
      properties: { Me: ['orgs'] },
    });
    expect(cut.properties).toEqual({ Me: ['orgs'] });
    expect(cut.schemas).toEqual(['Org']);
    const me = cut.document.components!.schemas!.Me as { properties: object; required: string[] };
    expect(Object.keys(me.properties)).toEqual(['id']);
    expect(me.required).toEqual(['id']);
    expect(cut.document.components!.securitySchemes).toEqual({ bearer: { type: 'http' } });
    const ops = cut.document.paths;
    expect(ops['/api/v1/me']!.get!.security).toEqual([{ bearer: [] }]);
    // Nothing left of its only scheme: the operation names none.
    expect(ops['/api/v1/open']!.get!.security).toBeUndefined();
    // The document given is never changed.
    expect(
      Object.keys((withMore.components!.schemas!.Me as { properties: object }).properties),
    ).toEqual(['id', 'orgs']);
  });

  it('takes out what another route’s list may be asked for, and nothing else of that name', () => {
    const list = {
      operationId: 'A_list',
      parameters: [
        { name: 'search', in: 'query', schema: { type: 'string' } },
        { name: 'channel', in: 'query', schema: ref('Both') },
        { name: 'channel', in: 'header', schema: { type: 'string' } },
      ],
      responses: {},
    };
    const asked: OpenApiDocument = {
      ...doc,
      paths: { '/api/v1/a': { get: list }, '/api/v1/z': { get: { ...list, operationId: 'Z' } } },
    };
    const cut = cutOpenApi(asked, ['/api/v1/z'], {
      parameters: { A_list: ['channel', 'nothing'], Z: ['search'] },
    });
    expect(cut.parameters).toEqual({ A_list: ['channel'] });
    expect(cut.document.paths['/api/v1/a']!.get!.parameters).toEqual([
      list.parameters[0],
      list.parameters[2],
    ]);
    expect(cut.schemas).toEqual(['Both']);
  });
});

describe('cutTypes', () => {
  const types = (query: string[]) =>
    [
      'export interface operations {',
      '    A_list: {',
      '        parameters: {',
      ...query,
      '            header?: never;',
      '        };',
      '    };',
      '    B_list: {',
      '        parameters: {',
      '            query?: {',
      '                channel?: string;',
      '            };',
      '        };',
      '    };',
      '}',
    ].join('\n');
  const nothing = { paths: [], operations: [], schemas: [] };

  it('takes a parameter out of its own operation, with its comment', () => {
    const asked = types([
      '            query?: {',
      '                search?: string;',
      '                /** @description Those who came by it */',
      '                channel?: "x" | "meta";',
      '            };',
    ]);
    expect(cutTypes(asked, { ...nothing, parameters: { A_list: ['channel'] } })).toBe(
      types(['            query?: {', '                search?: string;', '            };']),
    );
    expect(cutTypes(asked, { ...nothing, parameters: { A_list: ['search', 'channel'] } })).toBe(
      types(['            query?: never;']),
    );
  });

  it('leaves the operation after it alone when its own asks for nothing', () => {
    const asked = types(['            query?: never;']);
    expect(cutTypes(asked, { ...nothing, parameters: { A_list: ['channel'] } })).toBe(asked);
  });
});

describe('documentEdits', () => {
  it('is what each feature left out adds, together', () => {
    expect(documentEdits([])).toEqual({ securitySchemes: [], properties: {}, parameters: {} });
    expect(documentEdits(['organizations', 'marketing', 'follow-ups'])).toMatchObject({
      securitySchemes: ['organization'],
      properties: { MeDto: ['organizations'], CmsMessageDto: ['source', 'followUp'] },
      parameters: { CmsMessages_list: ['channel'] },
    });
  });
});

describe('the starter’s features', () => {
  const document = JSON.parse(
    readFileSync(join(STARTER, 'apps/api/openapi.json'), 'utf8'),
  ) as OpenApiDocument;
  const types = readFileSync(join(STARTER, 'packages/api-types/src/schema.d.ts'), 'utf8');
  const generator = join(STARTER, 'packages/api-types/node_modules/.bin/openapi-typescript');

  it.each([
    [['billing']],
    [['marketing']],
    [['follow-ups']],
    [['approvals']],
    [['payment-links']],
    [['webhooks']],
    [['cms', 'marketing']],
    [['places']],
    [['billing', 'cms', 'marketing']],
    [['organizations', 'billing']],
    [['organizations', 'billing', 'cms', 'marketing', 'follow-ups']],
  ] as const)(
    'cut out (%j), its types are the ones openapi-typescript writes for the cut document',
    (off) => {
      const cut = cutOpenApi(
        document,
        off.flatMap((f) => FEATURES[f].routes),
        documentEdits(off),
      );
      expect(cut.paths.length).toBeGreaterThan(0);
      const dir = tmp();
      writeFileSync(join(dir, 'openapi.json'), JSON.stringify(cut.document, null, 2));
      execFileSync(
        generator,
        [join(dir, 'openapi.json'), '-o', join(dir, 'schema.d.ts'), '--default-non-nullable=false'],
        { stdio: 'pipe' },
      );
      expect(cutTypes(types, cut)).toBe(readFileSync(join(dir, 'schema.d.ts'), 'utf8'));
    },
  );

  it('names folders, files, dependencies and scripts the starter has', () => {
    for (const f of FEATURE_NAMES) {
      for (const pattern of FEATURES[f].paths)
        expect(matchPaths(STARTER, pattern), `${f}: ${pattern}`).not.toEqual([]);
      for (const [manifest, deps] of Object.entries(FEATURES[f].dependencies)) {
        const pkg = JSON.parse(readFileSync(join(STARTER, manifest), 'utf8')) as {
          dependencies?: Record<string, string>;
          devDependencies?: Record<string, string>;
        };
        for (const d of deps)
          expect(
            pkg.dependencies?.[d] ?? pkg.devDependencies?.[d],
            `${manifest}: ${d}`,
          ).toBeDefined();
      }
      for (const [manifest, names] of Object.entries(FEATURES[f].scripts ?? {})) {
        const pkg = JSON.parse(readFileSync(join(STARTER, manifest), 'utf8')) as {
          scripts: Record<string, string>;
        };
        for (const name of names) expect(pkg.scripts[name], `${manifest}: ${name}`).toBeDefined();
      }
    }
  });

  it('names schemas and operations the document has, with what it says of them', () => {
    const { properties, parameters } = documentEdits(FEATURE_NAMES);
    const cut = cutOpenApi(document, [], { properties, parameters });
    expect(cut.properties).toEqual(properties);
    expect(cut.parameters).toEqual(parameters);
  });

  it('names, for each feature, the features it needs', () => {
    for (const f of FEATURE_NAMES)
      for (const n of FEATURES[f].needs ?? []) expect(FEATURE_NAMES).toContain(n);
    expect(FEATURES.billing.needs).toEqual(['organizations']);
  });

  it('marks its blocks in pairs, each naming a feature', () => {
    const skip = new Set(['node_modules', 'dist', 'generated', 'coverage', '.expo', 'build']);
    const walk = (dir: string): string[] =>
      readdirSync(dir).flatMap((e) => {
        const path = join(dir, e);
        if (skip.has(e) || e.startsWith('.react-router')) return [];
        return statSync(path).isDirectory() ? walk(path) : [path];
      });
    let marked = 0;
    for (const file of walk(STARTER)) {
      if (!/\.(ts|tsx|mjs|json|md|ya?ml|prisma|example)$/.test(file)) continue;
      const text = readFileSync(file, 'utf8');
      // A marker line goes whole: nothing but its comment may be on it (no code Prettier put there).
      for (const line of text.split('\n'))
        if (/rawasi:(feature|end) /.test(line))
          expect(line.trim(), file).toMatch(
            /^(\/\/|#|\*|\/\*|<!--|\{\/\*) ?rawasi:(feature|end) [a-z][a-z-]*(\|[a-z][a-z-]*)*( ?(-->|\*\/\}|\*\/))?$/,
          );
      const settled = settleFeatures(
        text,
        (name) => {
          expect(FEATURE_NAMES, `${file}: ${name}`).toContain(name);
          return true;
        },
        file,
      );
      if (settled !== undefined) marked++;
    }
    expect(marked).toBeGreaterThan(20);
  });
});
