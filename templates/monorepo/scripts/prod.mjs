// `pnpm prod:init`: deploy/.env for the production stack (deploy/compose.yml), from
// deploy/.env.example: the domains and the emails' settings asked (or given as options), the
// secrets made fresh. Never overwrites a deploy/.env. Then `pnpm prod:up` builds and starts it.
//
//   pnpm prod:init
//   pnpm prod:init --domain app.acme.sa --site-domain acme.sa --email ops@acme.sa \
//     --smtp-host smtp.example.com --smtp-user … --smtp-pass …     (or --resend-key re_…)
//
// The same domain for both puts the app at /admin beside the site (deploy/Caddyfile.one-domain).
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';

const EXAMPLE = 'deploy/.env.example';
const ENV = 'deploy/.env';
const say = (text) => process.stdout.write(`${text}\n`);
const fail = (text) => {
  process.stderr.write(`✖ ${text}\n`);
  process.exit(1);
};

const { values } = parseArgs({
  options: {
    domain: { type: 'string' },
    'site-domain': { type: 'string' },
    email: { type: 'string' },
    'admin-email': { type: 'string' },
    'smtp-host': { type: 'string' },
    'smtp-port': { type: 'string' },
    'smtp-user': { type: 'string' },
    'smtp-pass': { type: 'string' },
    'resend-key': { type: 'string' },
    'email-from': { type: 'string' },
  },
});

if (!existsSync(EXAMPLE)) fail(`${EXAMPLE} is missing`);
if (existsSync(ENV)) fail(`${ENV} exists already: edit it, or delete it to start again`);
const example = readFileSync(EXAMPLE, 'utf8');
const hasSite = /^SITE_DOMAIN=/m.test(example);
const project = JSON.parse(readFileSync('package.json', 'utf8')).name.replace(/^@[^/]+\//, '');

const rl = process.stdin.isTTY
  ? createInterface({ input: process.stdin, output: process.stdout })
  : undefined;
/** The option's value, else the answer to `question` (a terminal), else `fallback`. */
async function ask(value, question, fallback = '') {
  if (value !== undefined) return value.trim();
  if (!rl) return fallback;
  const a = (await rl.question(`${question}${fallback ? ` (${fallback})` : ''}: `)).trim();
  return a || fallback;
}
/** Where the app is when it shares the site's domain: the CMS gives no page this address. */
const ONE_DOMAIN_PATH = '/admin';
const DOMAIN = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i;

const appDomain = await ask(values.domain, 'The web app and the API’s domain (app.example.com)');
if (!DOMAIN.test(appDomain)) fail(`"${appDomain}" is not a domain: --domain app.example.com`);
const siteDomain = hasSite
  ? await ask(
      values['site-domain'],
      `The public site’s domain (example.com; or ${appDomain} again: the app is then at ${appDomain}${ONE_DOMAIN_PATH})`,
    )
  : undefined;
if (hasSite && !DOMAIN.test(siteDomain))
  fail(`"${siteDomain}" is not a domain: --site-domain example.com`);
const appPath = siteDomain?.toLowerCase() === appDomain.toLowerCase() ? ONE_DOMAIN_PATH : '';
const acme = await ask(values.email, 'Your email, for the certificates’ notices (Let’s Encrypt)');
if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(acme))
  fail(`"${acme}" is not an email: --email you@example.com (Caddy needs one for the certificates)`);
const adminEmail = await ask(
  values['admin-email'],
  'The first administrator’s email',
  acme || `admin@${appDomain}`,
);

say('\nEmails (invitations, password resets) go out through Resend or an SMTP server.');
const resendKey = await ask(values['resend-key'], 'Resend API key (empty for SMTP)', '');
const smtpHost = resendKey
  ? ''
  : await ask(values['smtp-host'], 'SMTP host (empty: no email until it is set)');
const smtp = !smtpHost
  ? {}
  : {
      SMTP_HOST: smtpHost,
      SMTP_PORT: await ask(values['smtp-port'], 'SMTP port', '587'),
      SMTP_USER: await ask(values['smtp-user'], 'SMTP user', ''),
      SMTP_PASS: await ask(values['smtp-pass'], 'SMTP password', ''),
    };
const emailDriver = resendKey ? 'resend' : smtpHost ? 'smtp' : 'none';
const emailFrom = await ask(
  values['email-from'],
  'The emails’ sender',
  `${project} <no-reply@${siteDomain ?? appDomain}>`,
);
rl?.close();

const adminPassword = randomBytes(18).toString('base64url');
const set = {
  PROJECT_NAME: project.replace(/[^a-z0-9-]/g, '-'),
  APP_DOMAIN: appDomain,
  ...(hasSite ? { SITE_DOMAIN: siteDomain, APP_PATH: appPath } : {}),
  ACME_EMAIL: acme,
  // Hex: it goes inside DATABASE_URL as it is.
  DATABASE_PASSWORD: randomBytes(24).toString('hex'),
  JWT_SECRET: randomBytes(48).toString('base64url'),
  ENCRYPTION_KEYS: `k1:${randomBytes(32).toString('base64')}`,
  // Encrypts the backups' copy off this server (BACKUP_S3_*).
  BACKUP_PASSWORD: randomBytes(32).toString('base64url'),
  SITE_API_KEY: randomBytes(32).toString('base64url'),
  ADMIN_EMAIL: adminEmail,
  ADMIN_PASSWORD: adminPassword,
  EMAIL_DRIVER: emailDriver,
  EMAIL_FROM: `"${emailFrom.replace(/"/g, "'")}"`,
  RESEND_API_KEY: resendKey,
  ...smtp,
};
const text = example
  .split('\n')
  .map((line) => {
    const key = /^([A-Z0-9_]+)=/.exec(line)?.[1];
    return key && key in set ? `${key}=${set[key]}` : line;
  })
  .join('\n');
writeFileSync(ENV, text, { mode: 0o600 });

const addresses = [
  existsSync('apps/web') && `  the app    https://${appDomain}${appPath}`,
  `  the API    https://${appDomain}/api/v1`,
  siteDomain && `  the site   https://${siteDomain}`,
].filter(Boolean);
const domains = [appDomain, appPath ? undefined : siteDomain].filter(Boolean);
say(`
${ENV} written. The first administrator: ${adminEmail} / ${adminPassword}

${addresses.join('\n')}

Point ${domains.join(' and ')} at this server (an A record), open
ports 80 and 443, then:

  pnpm prod:up        # builds and starts it all (again to deploy a new version)
  pnpm prod:logs      # what it is doing

A backup is taken every night, on this server. For a copy that outlives the server, fill in
BACKUP_S3_* in ${ENV}. Keep a copy of ${ENV} itself in your password manager: without its
ENCRYPTION_KEYS and BACKUP_PASSWORD, a backup brought back on another server is not whole.
`);
