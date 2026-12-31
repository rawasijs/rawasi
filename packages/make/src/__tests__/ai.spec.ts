import { mkdirSync, mkdtempSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  AI_SKILLS,
  aiInstall,
  guidelinesOf,
  installedPackages,
  parseAgents,
  savedAgents,
  prettyJson,
  withBlock,
  withoutBlock,
} from '../ai';
import { format } from 'prettier';

const PACKAGES = join(__dirname, '..', '..', '..');
const MAKE = join(PACKAGES, 'make');
const SHARED = join(PACKAGES, 'shared');

function put(root: string, path: string, text: string) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
}
const read = (root: string, path: string) => readFileSync(join(root, path), 'utf8');

/** A project made by create-rawasi, small: two parts with their rules, one package installed. */
function project(features = ['accounts', 'notifications']) {
  const root = mkdtempSync(join(tmpdir(), 'rawasi-ai-'));
  put(root, 'package.json', JSON.stringify({ name: 'acme', rawasi: { features } }, null, 2));
  put(root, 'pnpm-workspace.yaml', 'packages:\n  - apps/*\n');
  put(root, 'CLAUDE.md', '# Acme\n\nOur own rules.\n');
  put(root, 'apps/api/package.json', '{"name":"@acme/api"}');
  put(root, 'apps/api/CLAUDE.md', '# apps/api\n\nThe API’s rules.\n');
  put(root, 'apps/web/package.json', '{"name":"@acme/web"}');
  put(
    root,
    'apps/api/node_modules/@rawasi/zatca/package.json',
    '{"name":"@rawasi/zatca","version":"9.1.0"}',
  );
  put(root, 'apps/api/node_modules/@rawasi/zatca/ai/guidelines.md', 'Sign in the transaction.\n');
  return root;
}

describe('ai:install', () => {
  let root: string;
  beforeEach(() => {
    root = project();
  });
  const install = (o: Partial<Parameters<typeof aiInstall>[0]> = {}) =>
    aiInstall({ root, packageDirs: [MAKE, SHARED], ...o });

  it('finds the @rawasi packages installed, with their versions', () => {
    const found = installedPackages(root, [SHARED]);
    expect(found.map((p) => p.name)).toEqual(['@rawasi/shared', '@rawasi/zatca']);
    expect(found[1]!.version).toBe('9.1.0');
    expect(guidelinesOf(found)).toContain('### @rawasi/zatca 9.1.0\n\nSign in the transaction.');
  });

  it('adds the guidelines to CLAUDE.md in a block, and the skills for the features it has', () => {
    const r = install();
    expect(r.agents).toEqual(['claude', 'agents']);
    const claude = read(root, 'CLAUDE.md');
    expect(claude.startsWith('# Acme\n\nOur own rules.')).toBe(true);
    expect(claude).toContain('### @rawasi/zatca 9.1.0');
    expect(claude).toContain('### @rawasi/shared');
    expect(existsSync(join(root, '.claude/skills/rawasi-module/SKILL.md'))).toBe(true);
    expect(existsSync(join(root, '.claude/skills/rawasi-notification/SKILL.md'))).toBe(true);
    // No invoicing in this project: no skill for it.
    expect(existsSync(join(root, '.claude/skills/rawasi-invoicing'))).toBe(false);
    expect(read(root, '.claude/skills/rawasi-job/SKILL.md')).toMatch(/^---\nname: rawasi-job/);
  });

  it('gives the site’s skill to a project with a site, and each skill says when to use it', () => {
    const site = '.claude/skills/rawasi-site/SKILL.md';
    root = project(['accounts', 'cms', 'marketing', 'follow-ups', 'approvals', 'payment-links']);
    install();
    // The CMS without its public site: nothing there to change.
    expect(existsSync(join(root, site))).toBe(false);
    put(root, 'apps/site/package.json', '{"name":"@acme/site"}');
    install();
    expect(existsSync(join(root, site))).toBe(true);
    for (const skill of [
      'rawasi-marketing',
      'rawasi-follow-up',
      'rawasi-approval',
      'rawasi-payment-link',
    ])
      expect(existsSync(join(root, `.claude/skills/${skill}/SKILL.md`)), skill).toBe(true);
    for (const skill of Object.keys(AI_SKILLS)) {
      const text = readFileSync(join(MAKE, 'ai/skills', skill, 'SKILL.md'), 'utf8');
      expect(text, skill).toMatch(
        new RegExp(`^---\\nname: ${skill}\\ndescription: .*Use when .*\\n---\\n`),
      );
    }
  });

  it('writes AGENTS.md beside each CLAUDE.md, the root one with the guidelines', () => {
    install();
    const agents = read(root, 'AGENTS.md');
    expect(agents).toContain('Our own rules.');
    expect(agents).toContain('### @rawasi/zatca 9.1.0');
    expect(read(root, 'apps/api/AGENTS.md')).toContain('The API’s rules.');
    // A part without rules gets none.
    expect(existsSync(join(root, 'apps/web/AGENTS.md'))).toBe(false);
    expect(savedAgents(root)).toEqual(['claude', 'agents']);
  });

  it('changes nothing the second time, and keeps what the project wrote around its block', () => {
    install();
    expect(install({ check: true }).changed).toEqual([]);
    put(root, 'CLAUDE.md', `${read(root, 'CLAUDE.md')}\n## Ours, after it\n`);
    put(root, 'apps/api/node_modules/@rawasi/zatca/ai/guidelines.md', 'Newer advice.\n');
    // An upgrade: the check sees it, the update writes it, the project's words stay.
    expect(install({ check: true }).changed).toEqual(['CLAUDE.md', 'AGENTS.md']);
    install();
    const claude = read(root, 'CLAUDE.md');
    expect(claude).toContain('Newer advice.');
    expect(claude).not.toContain('Sign in the transaction.');
    expect(claude).toContain('## Ours, after it');
    expect(claude.match(/rawasi:ai:end/g)).toHaveLength(1);
  });

  it('writes Cursor’s and Copilot’s rules, and leaves alone a file someone took over', () => {
    const r = install({ agents: ['cursor', 'copilot'] });
    expect(r.changed).toEqual(
      expect.arrayContaining([
        '.cursor/rules/rawasi.mdc',
        '.cursor/rules/apps-api.mdc',
        '.github/copilot-instructions.md',
        '.github/instructions/apps-api.instructions.md',
      ]),
    );
    expect(read(root, '.cursor/rules/rawasi.mdc')).toMatch(
      /^---\ndescription: .*\nalwaysApply: true\n---/,
    );
    expect(read(root, '.cursor/rules/apps-api.mdc')).toContain("globs: 'apps/api/**'");
    expect(read(root, '.github/instructions/apps-api.instructions.md')).toMatch(
      /^---\napplyTo: 'apps\/api\/\*\*'\n---/,
    );
    // CLAUDE.md is left as it was: Claude Code was not chosen.
    expect(read(root, 'CLAUDE.md')).toBe('# Acme\n\nOur own rules.\n');

    put(root, '.github/copilot-instructions.md', 'Our own instructions now.\n');
    put(root, 'CLAUDE.md', '# Acme\n\nRules changed.\n');
    const again = install({ agents: ['cursor', 'copilot'] });
    expect(again.skipped).toEqual(['.github/copilot-instructions.md']);
    expect(read(root, '.github/copilot-instructions.md')).toBe('Our own instructions now.\n');
    expect(read(root, '.cursor/rules/rawasi.mdc')).toContain('Rules changed.');
  });

  it('registers rawasi mcp with each tool that reads a project’s MCP settings, keeping the rest', () => {
    put(root, '.mcp.json', JSON.stringify({ mcpServers: { other: { command: 'x' } } }));
    install({ agents: ['claude', 'cursor', 'copilot'] });
    const command = { command: 'pnpm', args: ['exec', 'rawasi', 'mcp'] };
    expect(JSON.parse(read(root, '.mcp.json'))).toEqual({
      mcpServers: { other: { command: 'x' }, rawasi: command },
    });
    expect(JSON.parse(read(root, '.cursor/mcp.json'))).toEqual({ mcpServers: { rawasi: command } });
    expect(JSON.parse(read(root, '.vscode/mcp.json'))).toEqual({
      servers: { rawasi: { type: 'stdio', ...command } },
    });
    expect(install({ agents: ['claude', 'cursor', 'copilot'], check: true }).changed).toEqual([]);
  });

  it('writes the MCP settings as the project’s Prettier would, so its format check passes', async () => {
    install({ agents: ['claude', 'cursor', 'copilot'] });
    for (const file of ['.mcp.json', '.cursor/mcp.json', '.vscode/mcp.json']) {
      const text = read(root, file);
      expect(await format(text, { parser: 'json', printWidth: 100 })).toBe(text);
    }
  });

  it('lays JSON out as Prettier does: short lists on one line, long ones one item a line', async () => {
    const values = [
      { a: { args: ['exec', 'rawasi', 'mcp'], empty: [], none: {}, n: [1, 2], x: null } },
      { list: Array.from({ length: 30 }, (_, i) => `item-number-${i}`) },
      { mixed: [{ a: 1 }, 'b'], deep: { deeper: { flags: [true, false] } } },
      [],
      'text',
    ];
    for (const value of values) {
      const text = prettyJson(value);
      expect(JSON.parse(text)).toEqual(value);
      expect(await format(text, { parser: 'json', printWidth: 100 })).toBe(text);
    }
  });

  it('refuses a tool it does not know, and a folder that is no project', () => {
    expect(parseAgents('cursor, claude')).toEqual(['claude', 'cursor']);
    expect(() => parseAgents('claude,vim')).toThrow(/vim/);
    expect(() => aiInstall({ root: mkdtempSync(join(tmpdir(), 'empty-')) })).toThrow(
      /create-rawasi/,
    );
  });
});

describe('the marked block', () => {
  it('is added once, replaced in place, and read past', () => {
    const once = withBlock('# Rules\n', 'A');
    expect(once).toMatch(/^# Rules\n\n<!-- rawasi:ai .*-->\n\nA\n\n<!-- rawasi:ai:end -->\n$/);
    const twice = withBlock(`${once}\nMine.\n`, 'B');
    expect(twice).toContain('\n\nB\n\n');
    expect(twice).not.toContain('\n\nA\n\n');
    expect(twice.endsWith('\nMine.\n')).toBe(true);
    expect(withoutBlock(twice)).toBe('# Rules\n\nMine.');
    expect(withBlock('', 'C')).toMatch(/^<!-- rawasi:ai/);
  });
});
