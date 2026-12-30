// pnpm db:texts — corrections to the words of a site already running (content/changes.json). It
// tells what it would change; with `--save` it changes it, only where a page still says the old
// words, so what was edited in the admin stays. A page can be restored from its history there.
//
//   pnpm db:texts                       what would change
//   pnpm db:texts --save                … changed
//   pnpm db:texts --set example         one set by its key: those that wait are made only so
import { PrismaClient } from '../src/generated/prisma';
import { CHANGE_SETS, makeChanges, setsToMake } from './content/changes';

const say = (line: string) => process.stdout.write(`${line}\n`);

async function main() {
  const args = process.argv.slice(2);
  const save = args.includes('--save');
  const named = args.includes('--set') ? (args[args.indexOf('--set') + 1] ?? '') : undefined;
  const sets = setsToMake(CHANGE_SETS, named);
  const prisma = new PrismaClient();
  let count = 0;
  try {
    for (const set of sets) {
      say(`\n${set.about}`);
      for (const { entry, changed, left } of await makeChanges(prisma, set, { save })) {
        say(`\n  ${entry}`);
        for (const what of changed) say(`    ${save ? 'changed' : 'to change'}: ${what}`);
        for (const what of left) say(`    left as it is: ${what}`);
        count += changed.length;
      }
    }
  } finally {
    await prisma.$disconnect();
  }
  if (count === 0) say('\nNothing to change.');
  else say(save ? `\n${count} changes saved.` : '\nNothing is saved yet: add --save.');
}

main().catch((e: unknown) => {
  process.stderr.write(`${e instanceof Error ? e.message : String(e)}\n`);
  process.exitCode = 1;
});
