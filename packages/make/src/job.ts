import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseFields, type Field } from './fields';
import { MakeError, insertBefore, writeAll } from './write';

/** Payload field types: JSON-safe, so no `datetime` (send an ISO string as `string`). */
const PAYLOAD_TS: Partial<Record<Field['type'], string>> = {
  string: 'string',
  text: 'string',
  int: 'number',
  money: 'number',
  boolean: 'boolean',
  date: 'string',
  uuid: 'string',
};

/** Why the other types stay out of a payload. */
const NOT_IN_PAYLOAD: Partial<Record<Field['type'], string>> = {
  datetime: 'a payload is JSON, use string for a time',
  ref: 'a payload carries plain ids, use uuid',
  enum: 'use string (the handler checks the value)',
  mobile: 'a payload carries ids, never personal data: send the record’s id (uuid)',
};

const KEBAB = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

export interface MakeJobOptions {
  root: string;
  /** Kebab-case, a verb first: `send-receipt`, `release-deposits`. */
  name: string;
  /** The feature module it belongs to (its folder under src/modules). */
  module: string;
  /** Payload fields, as for make:module; default none. */
  data?: string;
  /** A cron schedule (Asia/Riyadh): the job also runs on its own. */
  cron?: string;
}

const pascal = (kebab: string) =>
  kebab
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('');

/** Five or six cron fields of digits and `* / , -`; anything else is refused before it is written. */
const CRON = /^(?:[\d*/,-]+\s+){4,5}[\d*/,-]+$/;

/**
 * Writes a job into a feature module: its definition, its handler (registered in the module) and
 * a spec; with `cron`, its schedule in `src/jobs/schedules.ts`. Refuses to overwrite anything.
 */
export async function makeJob(o: MakeJobOptions): Promise<string[]> {
  if (!KEBAB.test(o.name)) throw new MakeError(`"${o.name}" must be kebab-case, like send-receipt`);
  if (o.cron !== undefined && !CRON.test(o.cron.trim()))
    throw new MakeError(`"${o.cron}" is not a cron like "0 3 * * *"`);
  const fields = o.data ? parseFields(o.data) : [];
  const bad = fields.find((f) => !PAYLOAD_TS[f.type]);
  if (bad)
    throw new MakeError(
      `Field "${bad.name}": ${NOT_IN_PAYLOAD[bad.type] ?? 'not allowed in a payload'}`,
    );
  const required = fields.find((f) => !f.optional);
  if (o.cron && required)
    throw new MakeError(
      `A scheduled job runs with no payload: make "${required.name}" optional (${required.name}:${required.type}?) or drop --cron`,
    );

  const P = pascal(o.name);
  const CONST = o.name.replace(/-/g, '_').toUpperCase();
  const dir = `src/modules/${o.module}`;
  const moduleFile = `${dir}/${o.module}.module.ts`;
  const files = {
    job: `${dir}/jobs/${o.name}.job.ts`,
    handler: `${dir}/jobs/${o.name}.handler.ts`,
    spec: `${dir}/tests/${o.name}.handler.spec.ts`,
  };
  const abs = (f: string) => join(o.root, f);
  if (!existsSync(abs(moduleFile)))
    throw new MakeError(`${moduleFile} not found: make the module first`);
  for (const f of Object.values(files))
    if (existsSync(abs(f))) throw new MakeError(`${f} already exists`);
  const schedulesFile = 'src/jobs/schedules.ts';
  if (o.cron && !existsSync(abs(schedulesFile)))
    throw new MakeError(`${schedulesFile} not found: this project predates jobs in the starter`);

  const type = `${P}Data`;
  const payload = fields.length
    ? [
        `export interface ${type} {`,
        ...fields.map((f) => `  ${f.name}${f.optional ? '?' : ''}: ${PAYLOAD_TS[f.type]!};`),
        '}',
      ]
    : [`export type ${type} = Record<string, never>;`];
  const sample = `{ ${fields
    .map((f) => {
      const v = {
        string: "'a'",
        text: "'a'",
        int: '1',
        money: '100',
        boolean: 'true',
        date: "'2026-01-15'",
        uuid: "'7d2c1a40-3e8b-4f6a-9c1d-2b5e8f0a1c33'",
      } as Record<string, string>;
      return `${f.name}: ${v[f.type]}`;
    })
    .join(', ')} }`;

  const out: Record<string, string> = {
    [files.job]: [
      "import { defineJob } from '@rawasi/nest-jobs';",
      '',
      '/** Ids and small values only: the handler reads today’s data, so a retry is never stale. */',
      ...payload,
      '',
      `export const ${CONST} = defineJob<${type}>('${o.name}', { attempts: 3 });`,
      '',
    ].join('\n'),
    [files.handler]: [
      "import { Injectable, Logger } from '@nestjs/common';",
      "import { HandlesJob, type JobContext, type JobHandler } from '@rawasi/nest-jobs';",
      `import { ${CONST}, type ${type} } from './${o.name}.job';`,
      '',
      '/**',
      ` * Runs ${o.name}${o.cron ? ` (also on its schedule: ${o.cron.trim()})` : ''}. Throw to retry with backoff; throw`,
      ' * `PermanentJobError` when retrying can never help. Make it safe to run twice: a retry may',
      ' * follow a try that did part of the work.',
      ' */',
      '@Injectable()',
      `@HandlesJob(${CONST})`,
      `export class ${P}Handler implements JobHandler<${type}> {`,
      `  private readonly logger = new Logger(${P}Handler.name);`,
      '',
      `  handle(_data: ${type}, ctx: JobContext): Promise<void> {`,
      `    this.logger.log(\`${o.name} #\${ctx.id} (try \${ctx.attempt})\`);`,
      '    return Promise.resolve();',
      '  }',
      '}',
      '',
    ]
      .filter((l): l is string => l !== null)
      .join('\n'),
    [files.spec]: [
      "import { describe, expect, it } from 'vitest';",
      `import { ${P}Handler } from '../jobs/${o.name}.handler';`,
      `import { ${CONST} } from '../jobs/${o.name}.job';`,
      '',
      `describe('${P}Handler', () => {`,
      `  it('is the ${o.name} job', () => {`,
      `    expect(${CONST}.name).toBe('${o.name}');`,
      '  });',
      '',
      "  it('runs', async () => {",
      `    await expect(new ${P}Handler().handle(${sample}, { id: '1', name: '${o.name}', attempt: 1, requestId: 'r' })).resolves.toBeUndefined();`,
      '  });',
      '});',
      '',
    ].join('\n'),
  };

  // Register the handler in its module: imported, and first in `providers`.
  let mod = readFileSync(abs(moduleFile), 'utf8');
  if (!/providers:\s*\[/.test(mod))
    throw new MakeError(`${moduleFile}: no providers list to add the handler to`);
  mod = mod.replace(/providers:\s*\[/, (m) => `${m}\n    ${P}Handler,`);
  const lastImport = [...mod.matchAll(/^import .*?;$/gms)].at(-1);
  const at = lastImport ? lastImport.index + lastImport[0].length : 0;
  mod = `${mod.slice(0, at)}\nimport { ${P}Handler } from './jobs/${o.name}.handler';${mod.slice(at)}`;
  out[moduleFile] = mod;

  if (o.cron) {
    let s = readFileSync(abs(schedulesFile), 'utf8');
    s = insertBefore(
      s,
      'rawasi:schedule-imports',
      `import { ${CONST} } from '../modules/${o.module}/jobs/${o.name}.job';\n`,
      schedulesFile,
    );
    s = insertBefore(
      s,
      'rawasi:schedules',
      `  { job: ${CONST}, cron: '${o.cron.trim()}' },\n`,
      schedulesFile,
    );
    out[schedulesFile] = s;
  }

  await writeAll(o.root, out);
  return Object.keys(out);
}
