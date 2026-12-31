// `rawasi ai:install` / `ai:update`: what AI coding tools read in this project, written for each
// tool in its own format from the @rawasi packages it has installed (their guidelines, at their
// versions), the project's own CLAUDE.md files and the skills for the features it has.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { workspaceMembers } from './vendor';
import { MakeError } from './write';

/** The tools `ai:install` writes for, and what each reads. */
export const AI_AGENTS = {
  claude: 'Claude Code: CLAUDE.md and .claude/skills',
  agents: 'AGENTS.md: Codex, Gemini CLI, Jules, Copilot’s coding agent and others',
  cursor: 'Cursor: .cursor/rules',
  copilot: 'GitHub Copilot: .github/copilot-instructions.md and .github/instructions',
} as const;
export type AiAgent = keyof typeof AI_AGENTS;
export const AI_AGENT_NAMES = Object.keys(AI_AGENTS) as AiAgent[];
/** What `--yes` and a new project start with. */
export const DEFAULT_AI_AGENTS: readonly AiAgent[] = ['claude', 'agents'];

/** The skills and what each needs of the project: its features, or an app by its folder (none: every project). */
export const AI_SKILLS: Readonly<Record<string, readonly string[]>> = {
  'rawasi-module': ['accounts'],
  'rawasi-job': [],
  'rawasi-feature': [],
  'rawasi-invoicing': ['invoicing'],
  'rawasi-notification': ['notifications'],
  'rawasi-site': ['cms', 'apps/site'],
  'rawasi-marketing': ['marketing'],
  'rawasi-follow-up': ['follow-ups'],
  'rawasi-approval': ['approvals'],
  'rawasi-payment-link': ['payment-links'],
  'rawasi-webhook': ['webhooks'],
};

/** How each tool starts `rawasi mcp`, the project's own MCP server. */
const MCP_COMMAND = { command: 'pnpm', args: ['exec', 'rawasi', 'mcp'] };
/** The MCP settings each tool reads in the project, and where the server goes in them. */
const MCP_FILES: Partial<Record<AiAgent, { path: string; key: string; entry: object }>> = {
  claude: { path: '.mcp.json', key: 'mcpServers', entry: MCP_COMMAND },
  cursor: { path: '.cursor/mcp.json', key: 'mcpServers', entry: MCP_COMMAND },
  copilot: { path: '.vscode/mcp.json', key: 'servers', entry: { type: 'stdio', ...MCP_COMMAND } },
};

/** The starter's Prettier width (`.prettierrc.json`). */
const PRINT_WIDTH = 100;

const isScalar = (v: unknown) => v === null || typeof v !== 'object';

/**
 * JSON laid out as Prettier lays it out (so a project's `prettier --check` passes on what this
 * writes): objects one key a line, a list of plain values on one line when it fits the width.
 * Prettier packs a long list of numbers several to a line; nothing written here has one.
 */
export function prettyJson(value: unknown, width = PRINT_WIDTH): string {
  const lay = (v: unknown, indent: string, lead: number): string => {
    if (isScalar(v)) return JSON.stringify(v);
    const inner = `${indent}  `;
    if (Array.isArray(v)) {
      if (v.length === 0) return '[]';
      if (v.every(isScalar)) {
        const flat = `[${v.map((x) => JSON.stringify(x)).join(', ')}]`;
        // `lead`: what precedes it on its line; the comma after it counts too.
        if (lead + flat.length + 1 <= width) return flat;
      }
      return `[\n${v.map((x) => `${inner}${lay(x, inner, inner.length)}`).join(',\n')}\n${indent}]`;
    }
    const entries = Object.entries(v as Record<string, unknown>);
    if (entries.length === 0) return '{}';
    return `{\n${entries
      .map(([k, x]) => {
        const head = `${inner}${JSON.stringify(k)}: `;
        return `${head}${lay(x, inner, head.length)}`;
      })
      .join(',\n')}\n${indent}}`;
  };
  return `${lay(value, '', 0)}\n`;
}

/** `text` (a JSON settings file, or nothing) with the `rawasi` server set under `key`. */
export function withMcpServer(text: string | null, key: string, entry: object): string {
  const settings = (text?.trim() ? JSON.parse(text) : {}) as Record<string, unknown>;
  const servers = (settings[key] ?? {}) as Record<string, unknown>;
  return prettyJson({ ...settings, [key]: { ...servers, rawasi: entry } });
}

const START = '<!-- rawasi:ai — written by `pnpm rawasi ai:update`: edit outside this block -->';
const END = '<!-- rawasi:ai:end -->';
const OWNED = 'Written by `pnpm rawasi ai:update`';

export interface InstalledPackage {
  name: string;
  version: string;
  dir: string;
}

export interface AiInstallOptions {
  /** The monorepo's root. */
  root: string;
  /** The tools to write for; default: the ones saved in package.json, else `DEFAULT_AI_AGENTS`. */
  agents?: readonly AiAgent[];
  /** Write nothing: only say which files would change. */
  check?: boolean;
  /** Where else to look for @rawasi packages (tests; a checkout). */
  packageDirs?: readonly string[];
}

export interface AiInstallResult {
  agents: AiAgent[];
  /** The files written (or that would change, with `check`), relative to the root. */
  changed: string[];
  /** Files of ours that are someone else's now (no mark of ours in them): left alone. */
  skipped: string[];
  /** The packages whose guidelines were included. */
  packages: InstalledPackage[];
}

/** The @rawasi packages installed in the project: its members' node_modules, and `extra`. */
export function installedPackages(root: string, extra: readonly string[] = []): InstalledPackage[] {
  const found = new Map<string, InstalledPackage>();
  const look = (dir: string) => {
    if (!existsSync(join(dir, 'package.json')) || !existsSync(join(dir, 'ai'))) return;
    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as {
      name?: string;
      version?: string;
    };
    if (pkg.name?.startsWith('@rawasi/') && !found.has(pkg.name))
      found.set(pkg.name, { name: pkg.name, version: pkg.version ?? '', dir });
  };
  for (const member of [root, ...workspaceMembers(root)]) {
    const scope = join(member, 'node_modules', '@rawasi');
    if (existsSync(scope)) for (const name of readdirSync(scope)) look(join(scope, name));
  }
  for (const dir of extra) look(dir);
  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** The guidelines of the packages, one section each, at their versions. */
export function guidelinesOf(packages: readonly InstalledPackage[]): string {
  const sections = packages.flatMap((p) => {
    const file = join(p.dir, 'ai', 'guidelines.md');
    if (!existsSync(file)) return [];
    return [`### ${p.name} ${p.version}\n\n${readFileSync(file, 'utf8').trim()}`];
  });
  if (sections.length === 0) return '';
  return [
    '## The @rawasi packages',
    '',
    'How each @rawasi package this project uses is meant to be used, at the version installed. Use',
    'them; never copy or re-implement what they do.',
    '',
    sections.join('\n\n'),
  ].join('\n');
}

/** `text` with the block between our markers replaced by `content` (added at its end if none). */
export function withBlock(text: string, content: string): string {
  const block = `${START}\n\n${content.trim()}\n\n${END}`;
  const start = text.indexOf(START.slice(0, 20));
  const end = text.indexOf(END);
  if (start >= 0 && end > start)
    return `${text.slice(0, start)}${block}${text.slice(end + END.length)}`;
  return `${text.trimEnd()}${text.trim() ? '\n\n' : ''}${block}\n`;
}

/** `text` without our block: what the project itself wrote. */
export function withoutBlock(text: string): string {
  const start = text.indexOf(START.slice(0, 20));
  const end = text.indexOf(END);
  if (start < 0 || end < start) return text.trim();
  return [text.slice(0, start).trim(), text.slice(end + END.length).trim()]
    .filter(Boolean)
    .join('\n\n');
}

/** The project's features, as create-rawasi wrote them (every one when it did not). */
export function projectFeatures(root: string): string[] | null {
  const pkg = readJson(join(root, 'package.json'));
  const rawasi = pkg?.rawasi as { features?: unknown } | undefined;
  return Array.isArray(rawasi?.features) ? (rawasi.features as string[]) : null;
}

function readJson(file: string): Record<string, unknown> | null {
  return existsSync(file)
    ? (JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>)
    : null;
}

/** The tools saved in package.json (`"rawasi": { "ai": [...] }`). */
export function savedAgents(root: string): AiAgent[] | null {
  const rawasi = readJson(join(root, 'package.json'))?.rawasi as { ai?: unknown } | undefined;
  return Array.isArray(rawasi?.ai)
    ? (rawasi.ai as string[]).filter((a): a is AiAgent => a in AI_AGENTS)
    : null;
}

export function parseAgents(text: string): AiAgent[] {
  const names = text
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const unknown = names.filter((n) => !(n in AI_AGENTS));
  if (unknown.length)
    throw new MakeError(
      `Unknown AI tool: ${unknown.join(', ')}. One of: ${AI_AGENT_NAMES.join(', ')}`,
    );
  return AI_AGENT_NAMES.filter((a) => names.includes(a));
}

/** The folders with a CLAUDE.md: the root first, then each app and package. */
function ruleFolders(root: string): string[] {
  const members = workspaceMembers(root).filter((m) => existsSync(join(m, 'CLAUDE.md')));
  return [root, ...members.sort()].map((m) => relative(root, m));
}

const frontMatter = (fields: Record<string, string | boolean>) =>
  `---\n${Object.entries(fields)
    .map(([k, v]) => `${k}: ${typeof v === 'string' ? `'${v.replace(/'/g, "''")}'` : String(v)}`)
    .join('\n')}\n---\n`;

/**
 * Writes what each AI tool reads, from the project's CLAUDE.md files and the guidelines of the
 * @rawasi packages it has installed. The project's own words are never touched: what is ours sits
 * in a marked block (CLAUDE.md, AGENTS.md) or in files we made (they say so); a file of ours that
 * someone has taken over (our mark removed) is left alone and reported.
 */
export function aiInstall(options: AiInstallOptions): AiInstallResult {
  const { root } = options;
  if (!existsSync(join(root, 'package.json')))
    throw new MakeError('Run it in a project made by create-rawasi (no package.json here)');
  const agents = [...(options.agents ?? savedAgents(root) ?? DEFAULT_AI_AGENTS)];
  const packages = installedPackages(root, options.packageDirs);
  const guidelines = guidelinesOf(packages);
  const features = projectFeatures(root);
  const folders = ruleFolders(root);
  const rules = (folder: string) => {
    const file = join(root, folder, 'CLAUDE.md');
    return existsSync(file) ? withoutBlock(readFileSync(file, 'utf8')) : '';
  };
  const others = folders.filter((f) => f !== '');
  const pointer = others.length
    ? `Each part of the project has its own rules, read before working there: ${others
        .map((f) => `\`${f}/CLAUDE.md\``)
        .join(', ')}.`
    : '';

  const files = new Map<string, { content: string; block: boolean }>();
  const owned = (path: string, content: string) =>
    files.set(path, { content: `${content.trimEnd()}\n`, block: false });

  if (agents.includes('claude')) {
    if (guidelines) files.set('CLAUDE.md', { content: guidelines, block: true });
    const has = (need: string) =>
      need.startsWith('apps/')
        ? existsSync(join(root, need, 'package.json'))
        : !features || features.includes(need);
    for (const [skill, needs] of Object.entries(AI_SKILLS)) {
      if (!needs.every(has)) continue;
      const make = packages.find((p) => p.name === '@rawasi/make');
      const source = make && join(make.dir, 'ai', 'skills', skill, 'SKILL.md');
      if (!source || !existsSync(source)) continue;
      const text = readFileSync(source, 'utf8');
      owned(
        `.claude/skills/${skill}/SKILL.md`,
        text.replace(/\n---\n/, `\n---\n\n<!-- ${OWNED} (@rawasi/make ${make.version}) -->\n`),
      );
    }
  }
  if (agents.includes('agents')) {
    // The root's rules and the guidelines; each part's rules beside them, as AGENTS.md reads them.
    for (const folder of folders) {
      const text =
        folder === '' ? [rules(''), guidelines].filter(Boolean).join('\n\n') : rules(folder);
      if (text) files.set(join(folder, 'AGENTS.md'), { content: text, block: true });
    }
  }
  if (agents.includes('cursor')) {
    owned(
      '.cursor/rules/rawasi.mdc',
      `${frontMatter({ description: 'The project’s rules and the @rawasi packages’ guidelines', alwaysApply: true })}\n<!-- ${OWNED} -->\n\n${[rules(''), pointer, guidelines].filter(Boolean).join('\n\n')}`,
    );
    for (const folder of others)
      owned(
        `.cursor/rules/${folder.replace(/\//g, '-')}.mdc`,
        `${frontMatter({ description: `The rules of ${folder}`, globs: `${folder}/**`, alwaysApply: false })}\n<!-- ${OWNED} -->\n\n${rules(folder)}`,
      );
  }
  if (agents.includes('copilot')) {
    owned(
      '.github/copilot-instructions.md',
      `<!-- ${OWNED} -->\n\n${[rules(''), pointer, guidelines].filter(Boolean).join('\n\n')}`,
    );
    for (const folder of others)
      owned(
        `.github/instructions/${folder.replace(/\//g, '-')}.instructions.md`,
        `${frontMatter({ applyTo: `${folder}/**` })}\n<!-- ${OWNED} -->\n\n${rules(folder)}`,
      );
  }

  // The project's MCP server, registered with each tool that reads a project's MCP settings.
  const settings = new Map<string, string>();
  for (const agent of agents) {
    const mcp = MCP_FILES[agent];
    if (!mcp) continue;
    const file = join(root, mcp.path);
    settings.set(
      mcp.path,
      withMcpServer(existsSync(file) ? readFileSync(file, 'utf8') : null, mcp.key, mcp.entry),
    );
  }

  const changed: string[] = [];
  const skipped: string[] = [];
  for (const [path, after] of settings) {
    const file = join(root, path);
    if (existsSync(file) && readFileSync(file, 'utf8') === after) continue;
    changed.push(path);
    if (!options.check) {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, after);
    }
  }
  for (const [path, { content, block }] of files) {
    const file = join(root, path);
    const before = existsSync(file) ? readFileSync(file, 'utf8') : null;
    let after: string;
    if (block) after = withBlock(before ?? '', content);
    else if (before !== null && !before.includes(OWNED)) {
      skipped.push(path);
      continue;
    } else after = content;
    if (after === before) continue;
    changed.push(path);
    if (!options.check) {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, after);
    }
  }
  if (!options.check) saveAgents(root, agents);
  return { agents, changed, skipped, packages };
}

function saveAgents(root: string, agents: readonly AiAgent[]) {
  const file = join(root, 'package.json');
  const text = readFileSync(file, 'utf8');
  const pkg = JSON.parse(text) as { rawasi?: Record<string, unknown> };
  const rawasi = { ...(pkg.rawasi ?? {}), ai: [...agents] };
  if (JSON.stringify(pkg.rawasi?.ai) === JSON.stringify(rawasi.ai)) return;
  writeFileSync(file, `${JSON.stringify({ ...pkg, rawasi }, null, 2)}\n`);
}
