import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';

import { pendingChanges, publishAll, publishOrder, readPackages } from './publish.mjs';

const pkg = (name, needs = []) => ({ name, version: '1.0.0', dir: `/x/${name}`, needs });

/** Runs publishAll with these packages on npm already and these refused, recording what went. */
function run(packages, { onNpm = [], refuse = [], changed = [] } = {}) {
  const tried = [];
  const result = publishAll(packages, {
    isOnNpm: ({ name }) => onNpm.includes(name),
    publish: ({ name }) => {
      tried.push(name);
      return refuse.includes(name) ? { ok: false, reason: 'E429' } : { ok: true };
    },
    changed: new Set(changed),
  });
  return { ...result, tried };
}

describe('publishOrder', () => {
  it('puts each package after the packages it needs, ties by name', () => {
    const order = publishOrder([pkg('c', ['b']), pkg('b', ['a']), pkg('z'), pkg('a')]);
    assert.deepEqual(
      order.map((p) => p.name),
      ['a', 'z', 'b', 'c'],
    );
  });

  it('ignores needs outside the list', () => {
    assert.deepEqual(
      publishOrder([pkg('a', ['elsewhere'])]).map((p) => p.name),
      ['a'],
    );
  });

  it('refuses packages that need each other', () => {
    assert.throws(() => publishOrder([pkg('a', ['b']), pkg('b', ['a'])]), /need each other: a, b/);
  });
});

describe('publishAll', () => {
  it('publishes what is not on npm and skips what is', () => {
    const result = run([pkg('a'), pkg('b', ['a'])], { onNpm: ['a'] });
    assert.deepEqual(result.tried, ['b']);
    assert.deepEqual(result.already, ['a']);
    assert.deepEqual(result.published, ['b']);
    assert.equal(result.complete, true);
  });

  it('goes on past a refused package and holds back only what needs it', () => {
    const packages = [
      pkg('new'),
      pkg('kept', ['shared']),
      pkg('shared'),
      pkg('uses-new', ['new']),
      pkg('uses-that', ['uses-new']),
    ];
    const result = run(packages, { onNpm: ['shared'], refuse: ['new'] });
    assert.deepEqual(result.tried, ['new', 'kept']);
    assert.deepEqual(result.published, ['kept']);
    assert.deepEqual(result.refused, [{ name: 'new', reason: 'E429' }]);
    assert.deepEqual(result.waiting, [
      { name: 'uses-new', missing: ['new'] },
      { name: 'uses-that', missing: ['uses-new'] },
    ]);
    assert.equal(result.complete, false);
  });

  it('holds the starter back until every package its template names is on npm', () => {
    const result = run([pkg('create-rawasi', ['jobs', 'shared']), pkg('jobs'), pkg('shared')], {
      onNpm: ['shared'],
      refuse: ['jobs'],
    });
    assert.deepEqual(result.waiting, [{ name: 'create-rawasi', missing: ['jobs'] }]);
    assert.equal(result.tried.includes('create-rawasi'), false);
  });

  it('leaves a package with a pending changeset, and what needs it, for the next version', () => {
    const result = run([pkg('a'), pkg('b', ['a'])], { changed: ['a'] });
    assert.deepEqual(result.tried, []);
    assert.deepEqual(result.changed, ['a']);
    assert.deepEqual(result.waiting, [{ name: 'b', missing: ['a'] }]);
  });

  it('counts a package with a pending changeset as there when its version is on npm', () => {
    const result = run([pkg('a'), pkg('b', ['a'])], { onNpm: ['a'], changed: ['a'] });
    assert.deepEqual(result.published, ['b']);
    assert.equal(result.complete, true);
  });
});

describe('reading the workspace', () => {
  const root = mkdtempSync(join(tmpdir(), 'rawasi-publish-'));
  after(() => rmSync(root, { recursive: true, force: true }));

  const write = (path, value) => {
    mkdirSync(join(root, path, '..'), { recursive: true });
    writeFileSync(join(root, path), typeof value === 'string' ? value : JSON.stringify(value));
  };

  write('packages/shared/package.json', { name: '@rawasi/shared', version: '2.0.0' });
  write('packages/jobs/package.json', {
    name: '@rawasi/jobs',
    version: '2.0.0',
    dependencies: { '@rawasi/shared': 'workspace:^', bullmq: '^5' },
    devDependencies: { '@rawasi/tsconfig': 'workspace:*' },
  });
  write('packages/tsconfig/package.json', { name: '@rawasi/tsconfig', version: '2.0.0' });
  write('packages/hidden/package.json', { name: 'hidden', version: '2.0.0', private: true });
  write('packages/create-app/package.json', { name: 'create-rawasi', version: '2.0.0' });
  write('packages/create-app/template/_package.json', {
    devDependencies: { '@rawasi/tsconfig': 'workspace:*' },
  });
  write('packages/create-app/template/apps/api/package.json', {
    dependencies: { '@rawasi/jobs': 'workspace:^', '@starter/shared': 'workspace:*' },
  });
  write('packages/create-app/template/node_modules/x/package.json', {
    dependencies: { '@rawasi/shared': '*' },
  });
  write('.changeset/README.md', '# Changesets');
  write('.changeset/config.json', '{}');
  write(
    '.changeset/one.md',
    '---\n\'create-rawasi\': minor\n"@rawasi/jobs": patch\n---\n\nText: here',
  );

  const byName = () => Object.fromEntries(readPackages(root).map((p) => [p.name, p]));

  it('reads the public packages with the workspace packages they depend on', () => {
    const packages = byName();
    assert.deepEqual(Object.keys(packages).sort(), [
      '@rawasi/jobs',
      '@rawasi/shared',
      '@rawasi/tsconfig',
      'create-rawasi',
    ]);
    assert.deepEqual(packages['@rawasi/jobs'].needs, ['@rawasi/shared']);
    assert.equal(packages['@rawasi/jobs'].version, '2.0.0');
  });

  it('makes the starter need every package its template names', () => {
    assert.deepEqual(byName()['create-rawasi'].needs, ['@rawasi/jobs', '@rawasi/tsconfig']);
  });

  it('reads the packages named in pending changesets', () => {
    assert.deepEqual([...pendingChanges(root)].sort(), ['@rawasi/jobs', 'create-rawasi']);
  });
});
