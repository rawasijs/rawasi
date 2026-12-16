// Publishes every package whose version is not on npm yet, from this commit (signed with provenance
// when NPM_CONFIG_PROVENANCE is set, as in CI). `changeset publish` stops at the first package npm
// refuses and leaves every package after it unpublished; here a refusal holds back only the packages
// that need the refused one. create-rawasi also waits for every @rawasi package its starter names, so
// `npm create rawasi` never makes a project that cannot install.
//
// A package named in a pending changeset has changed since its version: it is not published here, it
// goes out with its next version (the "Version packages" PR).
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

/** The CLI that copies the starter, and where its copy of the starter is (made by its build). */
const STARTER = { name: 'create-rawasi', template: 'packages/create-app/template' };
const MANIFESTS = new Set(['package.json', '_package.json']);

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const say = (line) => process.stdout.write(`${line}\n`);

/** Every package name the manifests under `dir` depend on, dev dependencies included. */
function namedIn(dir) {
  const names = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory() && entry.name !== 'node_modules') names.push(...namedIn(path));
    else if (entry.isFile() && MANIFESTS.has(entry.name)) {
      const json = readJson(path);
      for (const deps of [json.dependencies, json.devDependencies, json.peerDependencies]) {
        names.push(...Object.keys(deps ?? {}));
      }
    }
  }
  return names;
}

/**
 * The workspace's public packages under `packages/`, each with the packages of this workspace it
 * needs on npm before it can go: its dependencies and peers, and for create-rawasi every package its
 * starter names.
 */
export function readPackages(root) {
  const manifests = readdirSync(join(root, 'packages'))
    .map((dir) => join(root, 'packages', dir))
    .filter((dir) => existsSync(join(dir, 'package.json')))
    .map((dir) => ({ dir, json: readJson(join(dir, 'package.json')) }))
    .filter(({ json }) => !json.private);
  const ours = new Set(manifests.map(({ json }) => json.name));
  return manifests.map(({ dir, json }) => {
    const named = [json.dependencies, json.peerDependencies, json.optionalDependencies].flatMap(
      (deps) => Object.keys(deps ?? {}),
    );
    if (json.name === STARTER.name) {
      const template = join(root, STARTER.template);
      if (!existsSync(template)) throw new Error(`${STARTER.template} is missing: build first.`);
      named.push(...namedIn(template));
    }
    const needs = [...new Set(named)].filter((name) => ours.has(name) && name !== json.name);
    return { name: json.name, version: json.version, dir, needs: needs.sort() };
  });
}

/** The packages named in the changesets not yet turned into a version. */
export function pendingChanges(root) {
  const dir = join(root, '.changeset');
  const named = new Set();
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.md') || file === 'README.md') continue;
    const front = readFileSync(join(dir, file), 'utf8').split(/^---\s*$/m)[1] ?? '';
    for (const line of front.split('\n')) {
      const bump = /^\s*['"]?([^'"\s:]+)['"]?\s*:\s*(major|minor|patch)\s*$/.exec(line);
      if (bump) named.add(bump[1]);
    }
  }
  return named;
}

/** The packages in the order they can go: each after the packages it needs; ties by name. */
export function publishOrder(packages) {
  const ours = new Set(packages.map((pkg) => pkg.name));
  const placed = new Set();
  const order = [];
  while (order.length < packages.length) {
    const ready = packages
      .filter((pkg) => !placed.has(pkg.name))
      .filter((pkg) => pkg.needs.every((name) => placed.has(name) || !ours.has(name)))
      .sort((a, b) => (a.name < b.name ? -1 : 1));
    if (ready.length === 0) {
      const left = packages.filter((pkg) => !placed.has(pkg.name)).map((pkg) => pkg.name);
      throw new Error(`These packages need each other: ${left.join(', ')}`);
    }
    for (const pkg of ready) placed.add(pkg.name);
    order.push(...ready);
  }
  return order;
}

/**
 * Publishes, in order, each package whose version `isOnNpm` does not find. A package goes only
 * once every package it needs is on npm at its current version; one npm refuses is reported and
 * the rest go on. `complete` is true when every package's version is on npm afterwards.
 */
export function publishAll(packages, { isOnNpm, publish, changed = new Set() }) {
  const onNpm = new Set();
  const result = { already: [], published: [], refused: [], waiting: [], changed: [] };
  for (const pkg of publishOrder(packages)) {
    if (isOnNpm(pkg)) {
      onNpm.add(pkg.name);
      result.already.push(pkg.name);
    } else if (changed.has(pkg.name)) {
      result.changed.push(pkg.name);
    } else {
      const missing = pkg.needs.filter((name) => !onNpm.has(name));
      if (missing.length > 0) {
        result.waiting.push({ name: pkg.name, missing });
        continue;
      }
      const outcome = publish(pkg);
      if (outcome.ok) {
        onNpm.add(pkg.name);
        result.published.push(pkg.name);
      } else {
        result.refused.push({ name: pkg.name, reason: outcome.reason });
      }
    }
  }
  return { ...result, complete: onNpm.size === packages.length };
}

function isOnNpm({ name, version }) {
  const run = spawnSync('npm', ['view', `${name}@${version}`, 'version', '--json'], {
    encoding: 'utf8',
  });
  if (run.status === 0) return run.stdout.trim() !== '';
  if (/\bE404\b/.test(`${run.stdout}${run.stderr}`)) return false;
  throw new Error(`npm view ${name}@${version} failed:\n${run.stderr || run.stdout}`);
}

function publish({ name, version, dir }) {
  say(`\nPublishing ${name}@${version}`);
  const run = spawnSync(
    'pnpm',
    ['publish', '--access', 'public', '--tag', 'latest', '--no-git-checks'],
    { cwd: dir, encoding: 'utf8' },
  );
  process.stdout.write(run.stdout);
  process.stderr.write(run.stderr);
  if (run.status === 0) return { ok: true };
  const code = /\b(E\d{3}|E[A-Z]{3,})\b/.exec(`${run.stderr}${run.stdout}`)?.[1];
  return { ok: false, reason: code ?? `exit ${run.status}` };
}

function main() {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const result = publishAll(readPackages(root), {
    isOnNpm,
    publish,
    changed: pendingChanges(root),
  });
  say('');
  say(`Already on npm: ${result.already.length}`);
  if (result.published.length > 0) say(`Published: ${result.published.join(', ')}`);
  for (const { name, reason } of result.refused) say(`Refused by npm: ${name} (${reason})`);
  for (const { name, missing } of result.waiting) {
    say(`Waits for packages not on npm: ${name} (needs ${missing.join(', ')})`);
  }
  if (result.changed.length > 0) {
    say(`Changed since its version, goes out with the next: ${result.changed.join(', ')}`);
  }
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `complete=${result.complete}\n`);
  }
  if (result.refused.length > 0 || result.waiting.length > 0) process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
