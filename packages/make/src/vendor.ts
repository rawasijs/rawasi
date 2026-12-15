import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MakeError } from './write';

const SCOPE = '@rawasi/';
const VENDOR = 'vendor';
const TARBALL = /^rawasi-(.+)-(\d+\.\d+\.\d+(?:-[\w.]+)?)\.tgz$/;

interface PackageJson {
  name: string;
  version: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  pnpm?: { overrides?: Record<string, string> } & Record<string, unknown>;
}

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8')) as PackageJson;
const ours = (deps: Record<string, string> | undefined) =>
  Object.keys(deps ?? {}).filter((d) => d.startsWith(SCOPE));
/** What a package needs at install: its dependencies and the @rawasi peers it expects. */
const needs = (p: PackageJson) => [...ours(p.dependencies), ...ours(p.peerDependencies)];

export interface VendorOptions {
  /** The project's folder. */
  root: string;
  /**
   * A checkout of rawasijs/rawasi, built (`pnpm build`): packs from it.
   * Without it the packages come from the registry.
   */
  from?: string;
}

/**
 * Puts the project's @rawasi packages (and the ones they need) in `vendor/` and points
 * `pnpm.overrides` at them, so installs and CI need no registry token. Run it again to update;
 * `vendorOff` goes back to the registry.
 */
export function vendor(o: VendorOptions): string[] {
  const pkgPath = join(o.root, 'package.json');
  if (!existsSync(pkgPath)) throw new MakeError('No package.json here');
  const pkg = read(pkgPath);
  // A workspace (an API with its web app beside it): every member's packages count, and the
  // overrides stay at the root, where pnpm reads them.
  const members = workspaceMembers(o.root).map((dir) => {
    const path = join(dir, 'package.json');
    return { path, pkg: read(path) };
  });
  const all = [pkg, ...members.map((m) => m.pkg)];
  const direct = [
    ...new Set(all.flatMap((p) => [...ours(p.dependencies), ...ours(p.devDependencies)])),
  ];
  if (direct.length === 0) throw new MakeError('This project uses no @rawasi package');

  const dir = join(o.root, VENDOR);
  mkdirSync(dir, { recursive: true });
  const before = new Set(readdirSync(dir).filter((f) => TARBALL.test(f)));
  const packed = new Map<string, string>(); // name → file

  const sources = o.from ? platformPackages(o.from) : undefined;
  const queue = [...direct];
  while (queue.length > 0) {
    const name = queue.shift()!;
    if (packed.has(name)) continue;
    let manifest: PackageJson;
    if (sources) {
      const src = sources.get(name);
      if (!src) throw new MakeError(`${name} is not in ${o.from}/packages`);
      if (
        !existsSync(join(src, 'dist')) &&
        !name.endsWith('tsconfig') &&
        !name.endsWith('eslint-config')
      )
        throw new MakeError(`${name} is not built: run pnpm build in ${o.from}`);
      manifest = read(join(src, 'package.json'));
      execFileSync('pnpm', ['pack', '--pack-destination', dir], { cwd: src, stdio: 'pipe' });
    } else {
      const range =
        all.map((p) => p.dependencies?.[name] ?? p.devDependencies?.[name]).find(Boolean) ??
        'latest';
      const spec = range.startsWith('file:') ? name : `${name}@${range}`;
      // npm prints the file it wrote; its own package.json says what it needs.
      const file = execFileSync('npm', ['pack', spec, '--pack-destination', dir], {
        cwd: o.root,
        encoding: 'utf8',
      })
        .trim()
        .split('\n')
        .at(-1)!;
      manifest = JSON.parse(
        execFileSync('tar', ['-xOzf', join(dir, file), 'package/package.json'], {
          encoding: 'utf8',
        }),
      ) as PackageJson;
    }
    packed.set(name, `rawasi-${name.slice(SCOPE.length)}-${manifest.version}.tgz`);
    queue.push(...needs(manifest));
  }

  for (const f of before) if (![...packed.values()].includes(f)) rmSync(join(dir, f));
  const overrides = Object.fromEntries(
    Object.entries(pkg.pnpm?.overrides ?? {}).filter(([k]) => !k.startsWith(SCOPE)),
  );
  for (const [name, file] of [...packed].sort()) overrides[name] = `file:./${VENDOR}/${file}`;
  pkg.pnpm = { ...pkg.pnpm, overrides };
  // The ranges say which version the code was written for, even while the files come from vendor/.
  const pin = (p: PackageJson) => {
    for (const deps of [p.dependencies, p.devDependencies])
      for (const name of ours(deps)) deps![name] = `^${packed.get(name)!.match(TARBALL)![2]}`;
  };
  pin(pkg);
  writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
  for (const m of members) {
    pin(m.pkg);
    writeFileSync(m.path, JSON.stringify(m.pkg, null, 2) + '\n');
  }
  return [...packed.values()].sort();
}

/**
 * The folders of a pnpm workspace's members (`pnpm-workspace.yaml` → `packages:`), the root left
 * out: plain paths (`web`) and one level of `dir/*`; `!` exclusions are skipped.
 */
export function workspaceMembers(root: string): string[] {
  const file = join(root, 'pnpm-workspace.yaml');
  if (!existsSync(file)) return [];
  const patterns: string[] = [];
  let inPackages = false;
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (/^packages:\s*$/.test(line)) {
      inPackages = true;
      continue;
    }
    if (!inPackages) continue;
    const item = /^\s+-\s*['"]?([^'"#\s]+)['"]?\s*(#.*)?$/.exec(line);
    if (item) patterns.push(item[1]!);
    else if (/^\S/.test(line)) inPackages = false;
  }
  const dirs = new Set<string>();
  for (const p of patterns) {
    if (p.startsWith('!')) continue;
    if (/\/\*{1,2}$/.test(p)) {
      const base = join(root, p.replace(/\/\*{1,2}$/, ''));
      if (!existsSync(base)) continue;
      for (const d of readdirSync(base, { withFileTypes: true }))
        if (d.isDirectory() && existsSync(join(base, d.name, 'package.json')))
          dirs.add(join(base, d.name));
    } else if (existsSync(join(root, p, 'package.json'))) dirs.add(join(root, p));
  }
  return [...dirs].sort();
}

/** Back to the registry: no @rawasi overrides, no vendored files. */
export function vendorOff(root: string): void {
  const pkgPath = join(root, 'package.json');
  const pkg = read(pkgPath);
  if (pkg.pnpm?.overrides) {
    pkg.pnpm.overrides = Object.fromEntries(
      Object.entries(pkg.pnpm.overrides).filter(([k]) => !k.startsWith(SCOPE)),
    );
    if (Object.keys(pkg.pnpm.overrides).length === 0) delete pkg.pnpm.overrides;
  }
  writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
  const dir = join(root, VENDOR);
  if (existsSync(dir)) for (const f of readdirSync(dir)) if (TARBALL.test(f)) rmSync(join(dir, f));
}

function platformPackages(from: string): Map<string, string> {
  const dir = join(from, 'packages');
  if (!existsSync(dir)) throw new MakeError(`${from} is not a checkout of rawasijs/rawasi`);
  const map = new Map<string, string>();
  for (const d of readdirSync(dir)) {
    const p = join(dir, d, 'package.json');
    if (existsSync(p)) map.set(read(p).name, join(dir, d));
  }
  return map;
}
