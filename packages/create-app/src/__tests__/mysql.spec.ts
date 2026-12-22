import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FEATURE_NAMES, type FeatureName } from '../features';
import { testProject, type TestProject } from './project';

/**
 * Projects made for MySQL, with everything and with less: the API must compile and pass its
 * linter against the client Prisma makes for it. With CREATE_TEST_MYSQL_URL or
 * CREATE_TEST_MARIADB_URL (a database each, emptied first), its migrations run there, make what
 * the schema says, and its e2e tests pass. The other apps are the same on any database:
 * without-features.spec.ts has them.
 */
const SERVERS = [
  { name: 'MySQL', url: process.env.CREATE_TEST_MYSQL_URL },
  { name: 'MariaDB', url: process.env.CREATE_TEST_MARIADB_URL },
];
const VARIANTS: { name: string; features: readonly FeatureName[] }[] = [
  { name: 'every feature', features: FEATURE_NAMES },
  { name: 'accounts only', features: ['accounts'] },
  { name: 'the structure only', features: [] },
];

describe.each(VARIANTS)('a project on MySQL with $name', ({ features }) => {
  let project: TestProject;
  const api = (tool: string, args: string[], env: Record<string, string> = {}, input?: string) =>
    project.run('apps/api', tool, args, { env, input });

  beforeAll(() => {
    project = testProject({ apps: ['api'], features, engine: 'mysql' });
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
