import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { applyPlan, planSync, readConfig } from './plan';

const HELP = `sync-rules --from <path to the kits repository> [--project <dir>] [--check] [--dry-run]

Copies the kit's rules, skills and templates into the project, filling in the values from
the project's .rules-sync.json. Files the project lists in "skip", or that contain
"rules-sync: local", are left alone.

  --check    exit 1 when the project differs from the kit (for CI); writes nothing
  --dry-run  show what would change; writes nothing`;

async function main(): Promise<number> {
  const { values } = parseArgs({
    options: {
      from: { type: 'string' },
      project: { type: 'string', default: '.' },
      check: { type: 'boolean', default: false },
      'dry-run': { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
    },
  });
  if (values.help || !values.from) {
    process.stdout.write(`${HELP}\n`);
    return values.help ? 0 : 2;
  }
  const project = resolve(values.project);
  const plan = await planSync(resolve(values.from), project, await readConfig(project));
  const changes = plan.filter((f) => f.action === 'create' || f.action === 'update');

  for (const f of plan) {
    if (f.action !== 'same') process.stdout.write(`${f.action.padEnd(7)} ${f.target}\n`);
    if (f.unfilled.length)
      process.stdout.write(`        unfilled: ${f.unfilled.map((u) => `<${u}>`).join(' ')}\n`);
  }
  process.stdout.write(
    `${changes.length} to write, ${plan.filter((f) => f.action === 'same').length} up to date, ${plan.filter((f) => f.action === 'skipped').length} kept by the project\n`,
  );

  if (values.check) return changes.length > 0 ? 1 : 0;
  if (!values['dry-run']) await applyPlan(project, plan);
  return 0;
}

main().then(
  (code) => process.exit(code),
  (e: unknown) => {
    process.stderr.write(`sync-rules: ${e instanceof Error ? e.message : String(e)}\n`);
    process.exit(2);
  },
);
