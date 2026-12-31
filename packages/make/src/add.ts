import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MakeError } from './write';

export interface AddCommandOptions {
  /** A built checkout of rawasijs/rawasi: its create-rawasi instead of the registry's. */
  from?: string;
  /** Ask nothing. */
  yes?: boolean;
}

/** How the project was made (`"rawasi"` in its package.json). */
function madeBy(root: string): { version: string; engine?: string } {
  const file = join(root, 'package.json');
  const manifest = existsSync(file)
    ? (
        JSON.parse(readFileSync(file, 'utf8')) as {
          rawasi?: { version?: string; engine?: string };
        }
      ).rawasi
    : undefined;
  if (!manifest?.version)
    throw new MakeError(
      `${file} names no "rawasi": this project was made by an older create-rawasi, before features could be added`,
    );
  return { version: manifest.version, engine: manifest.engine };
}

/**
 * create-rawasi with these arguments, of the version the project was made with, so what it brings
 * comes from the same starter as the rest of it: from the registry (`pnpm dlx`), or from a built
 * checkout (`from`).
 */
function createRawasi(
  version: string,
  args: string[],
  from?: string,
): { command: string; args: string[] } {
  if (!from) return { command: 'pnpm', args: ['dlx', `create-rawasi@${version}`, ...args] };
  const cli = join(from, 'packages/create-app/dist/cli.js');
  if (!existsSync(cli))
    throw new MakeError(`${cli} not found: build the checkout first (pnpm build)`);
  return { command: process.execPath, args: [cli, ...args] };
}

/** The command `rawasi add <feature…>` runs: create-rawasi's `add`, of the project's version. */
export function addCommand(
  root: string,
  features: readonly string[],
  o: AddCommandOptions = {},
): { command: string; args: string[] } {
  if (features.length === 0)
    throw new MakeError(
      'Name a feature to add: accounts, organizations, billing, cms, marketing, follow-ups, approvals, payment-links, webhooks, places, audit, attachments, spreadsheets, invoicing, notifications, assistant, visitor-chat, articles, whatsapp or connections',
    );
  const { version } = madeBy(root);
  const args = ['add', ...features, '--dir', root, ...(o.yes ? ['--yes'] : [])];
  return createRawasi(version, args, o.from);
}

export interface UseCommandOptions extends AddCommandOptions {
  /** Where it runs while the project is developed: `docker` or `local`. */
  db?: string;
  /** The address of a server of the project's own. */
  databaseUrl?: string;
}

/** The command `rawasi db use <engine>` runs: create-rawasi's `use`, of the project's version. */
export function useCommand(
  root: string,
  engine: string | undefined,
  o: UseCommandOptions = {},
): { command: string; args: string[] } {
  if (!engine) throw new MakeError('Name the database to move the project to: mysql or mariadb');
  const { version, engine: now } = madeBy(root);
  // The create-rawasi of such a project has no `use`: it would start a project in a folder of
  // that name.
  if (!now)
    throw new MakeError(
      `This project was made by create-rawasi ${version}, from before there was a choice of database: its code is written for PostgreSQL alone`,
    );
  const args = [
    ...['use', engine, '--dir', root],
    ...(o.db ? ['--db', o.db] : []),
    ...(o.databaseUrl ? ['--database-url', o.databaseUrl] : []),
    ...(o.yes ? ['--yes'] : []),
  ];
  return createRawasi(version, args, o.from);
}
