import { basename, relative } from 'node:path';
import { parseArgs } from 'node:util';
import { vendor } from '@rawasi/make';
import { createApp, CreateAppError, scopeOf } from './index';

const HELP = `create-rawasi <folder> [--name <package-name>] [--title <name people see>] [--vendor <platform checkout>]

Starts a new project from the platform starter, a pnpm monorepo: the API (NestJS + Prisma), the
web app (React, Vite), the public site (React Router, the CMS's pages and posts) and the phone app
(Expo), with sign-in, people, roles and permissions, the packages they share, tests and CI, on
the @rawasi packages.

  --name     the root package's name (default: the folder's); its scope names the project's own
             packages: acme → @acme/api, @acme/web, @acme/mobile, @acme/shared…
  --title    the name the apps show (default: «التطبيق»)
  --vendor   pack the @rawasi packages from a built checkout of rawasijs/rawasi into the
             project's vendor/: install and CI then need no registry token`;

function main(): number {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      name: { type: 'string' },
      title: { type: 'string' },
      vendor: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  const dir = positionals[0];
  if (values.help || !dir) {
    process.stdout.write(`${HELP}\n`);
    return dir || values.help ? 0 : 1;
  }
  try {
    const target = createApp({ targetDir: dir, name: values.name, title: values.title });
    if (values.vendor) vendor({ root: target, from: values.vendor });
    const cd = relative(process.cwd(), target) || '.';
    const scope = scopeOf(values.name ?? basename(target));
    process.stdout.write(
      [
        `Created ${target}`,
        '',
        'Next:',
        `  cd ${cd}`,
        values.vendor ? '  (the @rawasi packages are in vendor/)' : null,
        '  pnpm install',
        '  docker compose up -d                     # PostgreSQL, and Mailpit for emails',
        '  cp apps/api/.env.example apps/api/.env   # JWT_SECRET, ENCRYPTION_KEYS, ADMIN_*',
        '  pnpm db:migrate && pnpm db:seed',
        '  pnpm dev:api                             # http://localhost:3000/docs',
        '  pnpm dev:web                             # http://localhost:5173',
        '  pnpm dev:site                            # http://localhost:5174, the public site',
        '  pnpm dev:mobile                          # Expo',
        '',
        `The project's packages are ${scope}/api, ${scope}/web, ${scope}/mobile and ${scope}/shared…`,
        '',
      ]
        .filter((l) => l !== null)
        .join('\n'),
    );
    return 0;
  } catch (e) {
    if (e instanceof CreateAppError) {
      process.stderr.write(`${e.message}\n`);
      return 1;
    }
    throw e;
  }
}

process.exitCode = main();
