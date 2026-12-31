// `pnpm prod:restore <name>`: the production stack (deploy/) back to one of its backups, the
// database and the uploaded files. What is there now is backed up first, so this can be undone too.
// The app is stopped meanwhile, and started again after, its migrations run on what came back.
//
//   pnpm prod:backups                              # the names
//   pnpm prod:restore 2026-05-01_030000            # asks, then restores (--yes: does not ask)
//   pnpm prod:restore 2026-05-01_030000 --no-backup   # on a new server, with nothing to keep
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';

const say = (text) => process.stdout.write(`${text}\n`);
const fail = (text) => {
  process.stderr.write(`✖ ${text}\n`);
  process.exit(1);
};
const compose = (...args) =>
  spawnSync('docker', ['compose', '-f', 'deploy/compose.yml', ...args], { stdio: 'inherit' })
    .status === 0;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { yes: { type: 'boolean' }, 'no-backup': { type: 'boolean' } },
});
const [name] = positionals;
if (!existsSync('deploy/.env')) fail('deploy/.env is missing: pnpm prod:init, then pnpm prod:up');
if (!name) {
  compose('exec', '-T', 'backup', 'backup', 'list');
  fail('which one? pnpm prod:restore <name>');
}
if (!/^20\d\d-\d\d-\d\d_\d{6}$/.test(name)) fail(`"${name}" is not a backup: pnpm prod:backups`);

if (!values.yes) {
  if (!process.stdin.isTTY) fail('this replaces the database and the files: add --yes');
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  say(`This puts the database and the uploaded files back to ${name}.`);
  say('Everything written since then goes, and the app stops for a while.');
  const answer = (await rl.question('Continue? (yes/no) ')).trim().toLowerCase();
  rl.close();
  if (!['yes', 'y', 'نعم'].includes(answer)) fail('nothing was changed');
}

// Here already, or brought from the copy off this server, before anything stops.
if (!compose('exec', '-T', 'backup', 'backup', 'fetch', name)) fail('nothing was changed');

if (!values['no-backup']) {
  say('\nA backup of what is there now, first:');
  if (!compose('exec', '-T', 'backup', 'backup', 'now'))
    fail('it did not work, so nothing was changed (--no-backup goes on without it)');
}

// Nothing writes while the data is replaced.
if (!compose('stop', 'api')) fail('the API did not stop: nothing was changed');
const restored = compose('exec', '-T', 'backup', 'backup', 'restore', name);
// What Redis remembers (the cache, jobs in their queue) is of the data that just went.
if (restored) compose('exec', '-T', 'redis', 'redis-cli', 'FLUSHALL');
say('\nStarting the app again:');
const started = compose('up', '-d', '--no-build');
if (!restored) fail(`${name} was not restored: see above`);
if (!started) fail('restored, but the app did not start: pnpm prod:logs');
say(`\n✓ Back to ${name}.`);
