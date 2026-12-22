import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeModule } from '@rawasi/make';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FEATURE_NAMES } from '../features';
import { useEngine } from '../use';
import { STARTER, testProject, type TestProject } from './project';

/**
 * Projects made for MySQL, with everything and with less, and one moved to it from PostgreSQL: the
 * API must compile and pass its linter against the client Prisma makes for it. With
 * CREATE_TEST_MYSQL_URL or CREATE_TEST_MARIADB_URL (a database each, emptied first), its
 * migrations run there, make what the schema says, and its e2e tests pass. The other apps are the
 * same on any database: without-features.spec.ts has them.
 */
const SERVERS = [
  { name: 'MySQL', url: process.env.CREATE_TEST_MYSQL_URL },
  { name: 'MariaDB', url: process.env.CREATE_TEST_MARIADB_URL },
];
/** `rawasi db use mysql`, in a project with a module of its own and a field written by hand. */
async function moved(): Promise<TestProject> {
  const project = testProject({
    ...{ apps: ['api'], features: ['accounts', 'organizations', 'spreadsheets'] },
  });
  const api = join(project.dir, 'apps/api');
  await makeModule({
    ...{ root: api, resource: 'customers', now: new Date('2027-01-02T03:04:05Z') },
    fields: 'name:string mobile:mobile kind:enum:person|company credit:money visitedOn:date?',
  });
  // Its routes are not in the document: `pnpm api:types` writes them there, and is not run here.
  rmSync(join(api, 'test/e2e/openapi.e2e-spec.ts'));
  // MySQL keeps no default for a JSON column: whatever writes a customer, a file too, says it.
  const schema = join(api, 'prisma/schema.prisma');
  const text = readFileSync(schema, 'utf8');
  writeFileSync(schema, text.replace('  credit ', '  tags Json @default("[]")\n  credit '));
  useEngine({ root: project.dir, engine: 'mysql', templateDir: STARTER });
  project.run('apps/api', 'prisma', ['generate'], {
    env: { DATABASE_URL: 'mysql://x@127.0.0.1:1/x' },
  });
  return project;
}

const made = (features: Parameters<typeof testProject>[0]['features']) => () =>
  testProject({ apps: ['api'], features, engine: 'mysql' });
const VARIANTS: { name: string; make: () => TestProject | Promise<TestProject> }[] = [
  { name: 'with every feature', make: made(FEATURE_NAMES) },
  { name: 'with accounts only', make: made(['accounts']) },
  { name: 'with the structure only', make: made([]) },
  { name: 'moved from PostgreSQL', make: moved },
];

describe.each(VARIANTS)('a project on MySQL $name', ({ make }) => {
  let project: TestProject;
  const api = (tool: string, args: string[], env: Record<string, string> = {}, input?: string) =>
    project.run('apps/api', tool, args, { env, input });

  beforeAll(async () => {
    project = await make();
  }, 120_000);

  afterAll(() => project.remove());

  it('compiles and passes its linter', () => {
    api('tsc', ['--noEmit']);
    api('eslint', ['.']);
  }, 600_000);

  for (const { name, url } of SERVERS)
    it.runIf(url)(
      `migrates on ${name} without drift and passes its e2e tests`,
      () => {
        const env = { DATABASE_URL: url!, APP_TEMPLATE_DATABASE_URL: url! };
        const database = new URL(url!).pathname.slice(1);
        api(
          'prisma',
          ['db', 'execute', '--stdin', '--url', url!],
          env,
          `DROP DATABASE \`${database}\`; CREATE DATABASE \`${database}\`;`,
        );
        api('prisma', ['migrate', 'deploy'], env);
        api(
          'prisma',
          [
            'migrate',
            'diff',
            ...['--from-url', url!],
            ...['--to-schema-datamodel', 'prisma/schema.prisma'],
            '--exit-code',
          ],
          env,
        );
        const out = api('vitest', ['run', '--project', 'e2e'], env);
        expect(out).toMatch(/Test Files {2}\d+ passed/);
        expect(out).not.toMatch(/ failed/);
      },
      900_000,
    );
});
