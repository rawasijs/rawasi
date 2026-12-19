import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MakeError } from './write';

export interface AddCommandOptions {
  /** A built checkout of rawasijs/rawasi: its create-rawasi instead of the registry's. */
  from?: string;
  /** Ask nothing. */
  yes?: boolean;
}

/**
 * The command `rawasi add <feature…>` runs: create-rawasi's `add`, of the version the project was
 * made with (its package.json's `rawasi.version`), so the features come from the same starter as
 * the rest of it: from the registry (`pnpm dlx`), or from a built checkout (`--from`).
 */
export function addCommand(
  root: string,
  features: readonly string[],
  o: AddCommandOptions = {},
): { command: string; args: string[] } {
  if (features.length === 0)
    throw new MakeError(
      'Name a feature to add: accounts, organizations, billing, cms, audit, attachments, spreadsheets, invoicing, notifications, assistant or whatsapp',
    );
  const file = join(root, 'package.json');
  const manifest = existsSync(file)
    ? (JSON.parse(readFileSync(file, 'utf8')) as { rawasi?: { version?: string } }).rawasi
    : undefined;
  if (!manifest?.version)
    throw new MakeError(
      `${file} names no "rawasi": this project was made by an older create-rawasi, before features could be added`,
    );
  const rest = ['add', ...features, '--dir', root, ...(o.yes ? ['--yes'] : [])];
  if (o.from) {
    const cli = join(o.from, 'packages/create-app/dist/cli.js');
    if (!existsSync(cli))
      throw new MakeError(`${cli} not found: build the checkout first (pnpm build)`);
    return { command: process.execPath, args: [cli, ...rest] };
  }
  return { command: 'pnpm', args: ['dlx', `create-rawasi@${manifest.version}`, ...rest] };
}
