import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const stamp = (d: Date) => d.toISOString().replace(/\D/g, '').slice(0, 14);

/**
 * The new migration's folder time: now, or one second after the latest migration when that is
 * not earlier (two modules made in the same second, or a clock behind a teammate's), so Prisma
 * applies them in the order they were made.
 */
export function nextMigrationStamp(root: string, now: Date): string {
  const dir = join(root, 'prisma/migrations');
  const latest = existsSync(dir)
    ? readdirSync(dir)
        .map((d) => /^(\d{14})_/.exec(d)?.[1])
        .filter((x): x is string => Boolean(x))
        .sort()
        .at(-1)
    : undefined;
  const mine = stamp(now);
  return !latest || mine > latest ? mine : nextSecond(latest);
}

/** The migration folder time one second after `s` (two migrations made by one command). */
export function nextSecond(s: string): string {
  const t = s.replace(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)$/, '$1-$2-$3T$4:$5:$6Z');
  return stamp(new Date(new Date(t).getTime() + 1000));
}

/** Aligns the schema the way Prisma does (the reverse relations added to other models), when the project has Prisma. */
export function prismaFormat(root: string): void {
  const bin = join(root, 'node_modules/.bin/prisma');
  if (!existsSync(bin)) return;
  try {
    execFileSync(bin, ['format'], { cwd: root, stdio: 'pipe' });
  } catch {
    // Formatting is a nicety: an unformatted schema is still valid.
  }
}
