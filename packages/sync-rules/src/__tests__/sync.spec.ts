import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  applyPlan,
  fillPlaceholders,
  LOCAL_MARKER,
  planSync,
  readConfig,
  type SyncConfig,
} from '../plan';

let root: string;
const put = async (path: string, text: string) => {
  await mkdir(dirname(join(root, path)), { recursive: true });
  await writeFile(join(root, path), text);
};
const config: SyncConfig = {
  kit: 'monorepo',
  values: { NPM_SCOPE: 'acme' },
  skip: ['docs/rules/02-owned.md'],
};

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'sync-'));
  await put('kits/monorepo/rules/01-workspace.md', 'Use `@<NPM_SCOPE>/shared`. Ports: <API_PORT>.');
  await put('kits/monorepo/rules/02-owned.md', 'kit version');
  await put('kits/monorepo/rules/03-local.md', 'kit version');
  await put('kits/monorepo/skills/add-api-endpoint/SKILL.md', 'scope @<NPM_SCOPE>');
  await put(
    'kits/monorepo/templates/api/feature.ts.template',
    'class <FEATURE> from @<NPM_SCOPE>/shared',
  );
  await put('project/docs/rules/02-owned.md', 'project version');
  await put('project/docs/rules/03-local.md', `<!-- ${LOCAL_MARKER} -->\nproject version`);
  await put('project/docs/rules/00-regulatory.md', 'only in the project');
});
afterEach(() => rm(root, { recursive: true, force: true }));

describe('fillPlaceholders', () => {
  it('fills known values and reports the rest', () => {
    expect(fillPlaceholders('<A_B> and <MISSING> and <x>', { A_B: 'v' })).toEqual({
      text: 'v and <MISSING> and <x>',
      unfilled: ['MISSING'],
    });
  });
});

describe('planSync and applyPlan', () => {
  it('plans creates, keeps project-owned files and reports unfilled values', async () => {
    const plan = await planSync(join(root, 'kits'), join(root, 'project'), config);
    const byTarget = Object.fromEntries(plan.map((f) => [f.target, f]));
    expect(byTarget['docs/rules/01-workspace.md']).toMatchObject({
      action: 'create',
      content: 'Use `@acme/shared`. Ports: <API_PORT>.',
      unfilled: ['API_PORT'],
    });
    expect(byTarget['docs/rules/02-owned.md']?.action).toBe('skipped');
    expect(byTarget['docs/rules/03-local.md']?.action).toBe('skipped');
    expect(byTarget['.claude/skills/add-api-endpoint/SKILL.md']?.content).toBe('scope @acme');
    expect(byTarget['docs/templates/api/feature.ts.template']).toMatchObject({
      content: 'class <FEATURE> from @acme/shared',
      unfilled: [],
    });
    expect(byTarget['docs/rules/00-regulatory.md']).toBeUndefined();
  });

  it('writes only what changes, and is idempotent', async () => {
    const kits = join(root, 'kits');
    const project = join(root, 'project');
    expect(await applyPlan(project, await planSync(kits, project, config))).toBe(3);
    expect(await readFile(join(project, 'docs/rules/02-owned.md'), 'utf8')).toBe('project version');
    expect(await readFile(join(project, 'docs/rules/00-regulatory.md'), 'utf8')).toBe(
      'only in the project',
    );
    const again = await planSync(kits, project, config);
    expect(again.filter((f) => f.action === 'create' || f.action === 'update')).toEqual([]);
  });

  it('sees a project that drifted from the kit', async () => {
    const kits = join(root, 'kits');
    const project = join(root, 'project');
    await applyPlan(project, await planSync(kits, project, config));
    await put('project/docs/rules/01-workspace.md', 'edited by hand');
    const plan = await planSync(kits, project, config);
    expect(plan.find((f) => f.target === 'docs/rules/01-workspace.md')?.action).toBe('update');
  });

  it('reads and validates the project config', async () => {
    await put('project/.rules-sync.json', JSON.stringify(config));
    expect(await readConfig(join(root, 'project'))).toEqual(config);
    await put('project/.rules-sync.json', '{}');
    await expect(readConfig(join(root, 'project'))).rejects.toThrow(/kit/);
  });
});
