// `pnpm db:setup`: the database ready for the API, from nothing, in one command. It writes
// apps/api/.env if there is none, starts the database and Mailpit in Docker (with --docker), waits
// for the database, generates the Prisma client, applies every migration and runs the seed. Run it
// again any time: each step skips what is already done.
// rawasi:engine postgresql
// With --embedded, the database is the project's own PostgreSQL (`rawasi db start`), no Docker.
// rawasi:engine-end postgresql
// rawasi:feature accounts
// The .env gets fresh secrets, and the seed the roles and the first administrator.
// rawasi:end accounts
import { spawnSync } from 'node:child_process';
// rawasi:feature accounts
import { randomBytes } from 'node:crypto';
// rawasi:end accounts
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';

const docker = process.argv.includes('--docker');
// rawasi:engine postgresql
const embedded = process.argv.includes('--embedded');
// rawasi:engine-end postgresql
const EXAMPLE = 'apps/api/.env.example';
const ENV = 'apps/api/.env';
const win = process.platform === 'win32';

const say = (text) => process.stdout.write(`\n▸ ${text}\n`);
const fail = (text) => {
  process.stderr.write(`\n✖ ${text}\n`);
  process.exit(1);
};
const run = (cmd, args, quiet = false) =>
  spawnSync(cmd, args, { stdio: quiet ? 'ignore' : 'inherit', shell: win }).status === 0;

/** The value of `key` in a .env file's text, its quotes taken off. */
function valueOf(text, key) {
  const line = text.split('\n').find((l) => l.startsWith(`${key}=`));
  return line
    ?.slice(key.length + 1)
    .trim()
    .replace(/^"(.*)"$/, '$1');
}

/** Whether something answers on host:port within `ms`. */
function reachable(host, port, ms = 1000) {
  return new Promise((done) => {
    const socket = connect({ host, port });
    const end = (ok) => {
      socket.destroy();
      done(ok);
    };
    socket.setTimeout(ms, () => end(false));
    socket.once('connect', () => end(true));
    socket.once('error', () => end(false));
  });
}

// 1. The API's settings (with accounts, with secrets nobody else has).
if (!existsSync(ENV)) {
  if (!existsSync(EXAMPLE)) fail(`${EXAMPLE} is missing`);
  // rawasi:feature accounts
  const password = randomBytes(18).toString('base64url');
  // rawasi:end accounts
  const fresh = {
    // rawasi:feature accounts
    JWT_SECRET: randomBytes(48).toString('base64url'),
    ENCRYPTION_KEYS: `k1:${randomBytes(32).toString('base64')}`,
    ADMIN_PASSWORD: password,
    // rawasi:end accounts
  };
  const text = readFileSync(EXAMPLE, 'utf8')
    .split('\n')
    .map((l) => {
      const key = /^([A-Z0-9_]+)=/.exec(l)?.[1];
      return key && key in fresh ? `${key}=${fresh[key]}` : l;
    })
    .join('\n');
  writeFileSync(ENV, text, { mode: 0o600 });
  say(`${ENV} written from ${EXAMPLE}`);
  // rawasi:feature accounts
  say(`Fresh secrets in it. The first administrator's password: ${password}`);
  // rawasi:end accounts
}
const env = readFileSync(ENV, 'utf8');
const url = valueOf(env, 'DATABASE_URL');
if (!url) fail(`Set DATABASE_URL in ${ENV}`);
const { protocol, hostname, port: given } = new URL(url);
const port = Number(given || (protocol === 'mysql:' ? 3306 : 5432));

// 2. The database (and Mailpit) in Docker, when the project runs them there.
if (docker) {
  if (!run('docker', ['info'], true))
    fail(
      'Docker is not running: start Docker Desktop (or the docker service), then run this again.',
    );
  say('Starting the database and Mailpit (docker compose up -d --wait)');
  if (!run('docker', ['compose', 'up', '-d', '--wait'])) fail('docker compose up failed');
}

// rawasi:engine postgresql
// 2. Or the project's own PostgreSQL (the binaries came with pnpm install; the data stays in
// .data/postgres), created the first time.
if (embedded) {
  say("Starting the project's PostgreSQL (rawasi db start)");
  if (!run('pnpm', ['exec', 'rawasi', 'db', 'start'])) fail('The database did not start (above)');
}

// rawasi:engine-end postgresql
// 3. The database answers.
say(`Waiting for the database at ${hostname}:${port}`);
let up = false;
for (let i = 0; i < 60 && !up; i++) {
  up = await reachable(hostname, port);
  if (!up) await new Promise((r) => setTimeout(r, 1000));
}
if (!up)
  fail(
    docker
      ? 'The database did not start: docker compose logs'
      : `Nothing answers at ${hostname}:${port}: start the database, or fix DATABASE_URL in ${ENV}`,
  );

// 4. The Prisma client the API and the seed import, its tables, what every installation starts
// with (the seed).
say('Generating the database client (prisma generate)');
if (!run('pnpm', ['--filter', './apps/api', 'exec', 'prisma', 'generate']))
  fail('prisma generate failed');
say('Applying the migrations');
if (!run('pnpm', ['--filter', './apps/api', 'db:deploy'])) fail('The migrations failed (above)');
say('Adding what every installation starts with (pnpm db:seed)');
if (!run('pnpm', ['--filter', './apps/api', 'db:seed'])) fail('The seed failed (above)');

say('Ready: pnpm dev');
// rawasi:feature accounts
say(`Sign in as ${valueOf(env, 'ADMIN_EMAIL')}: its password is ADMIN_PASSWORD in ${ENV}`);
say('To fill it with made-up people and records in Arabic: pnpm db:demo');
// rawasi:end accounts
