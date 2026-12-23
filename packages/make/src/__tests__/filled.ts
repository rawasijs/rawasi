import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeFactory } from '../index';
import { parseModels } from '../schema';

/** The one table of the starter with a column the made-up data has nothing for: a file's bytes. */
const BYTES = 'SheetImportChunk';

/** Writes how the made-up records of every table a project has look, but that one's. */
export async function everyFactory(root: string): Promise<void> {
  const models = parseModels(readFileSync(join(root, 'prisma/schema.prisma'), 'utf8'));
  for (const { name, table } of models) if (name !== BYTES) await makeFactory({ root, table });
}

/** The tables left with nothing in them, once every one has its factory: none. */
export const emptyOf = (rows: Record<string, number>) =>
  Object.keys(rows).filter((model) => model !== BYTES && rows[model] === 0);

/** Counts every model's rows with the project's own client, whatever database it is on. */
const COUNT = `
const { Prisma, PrismaClient } = require('./src/generated/prisma');
const prisma = new PrismaClient();
void (async () => {
  const rows = {};
  for (const model of Object.values(Prisma.ModelName))
    rows[model] = await prisma[model.charAt(0).toLowerCase() + model.slice(1)].count();
  console.log(JSON.stringify(rows));
  await prisma.$disconnect();
})();
`;

/**
 * Fills a project's migrated database as `pnpm db:seed` and `pnpm db:demo` do (its API in `root`,
 * its client generated), and answers with how many rows each model then has.
 */
export function filled(root: string, url: string): Record<string, number> {
  const run = (bin: string, args: string[]) =>
    execFileSync(bin, args, {
      cwd: root,
      env: {
        ...process.env,
        DATABASE_URL: url,
        ADMIN_EMAIL: 'admin@example.com',
        ADMIN_PASSWORD: 'correct-horse-battery',
      },
      encoding: 'utf8',
      stdio: 'pipe',
    });
  for (const script of ['prisma/seed.ts', 'prisma/demo/run.ts'])
    run(join(root, 'node_modules/.bin/tsx'), [script]);
  return JSON.parse(run('node', ['-e', COUNT])) as Record<string, number>;
}
