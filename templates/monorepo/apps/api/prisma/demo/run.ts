// pnpm db:demo — made-up data in Arabic to work with, on top of what the seed adds (index.ts says
// what). For development only: every made-up person signs in with ADMIN_PASSWORD. Run it again any
// time: what is there already is not added twice.
import { Logger } from '@nestjs/common';
import { PrismaClient } from '../../src/generated/prisma';
import { fillDemo } from './index';

async function main() {
  const log = new Logger('Demo');
  const { NODE_ENV, ADMIN_EMAIL: adminEmail, ADMIN_PASSWORD: password } = process.env;
  if (NODE_ENV === 'production' || !adminEmail || !password) {
    log.error(
      NODE_ENV === 'production'
        ? 'Made-up data never goes in a production database (NODE_ENV=production)'
        : 'Set ADMIN_EMAIL and ADMIN_PASSWORD in apps/api/.env first',
    );
    process.exitCode = 1;
    return;
  }
  const prisma = new PrismaClient();
  try {
    const { signIn } = await fillDemo({ prisma, now: new Date(), adminEmail, password });
    log.log(
      'Made-up data added. These people sign in with ADMIN_PASSWORD, as everyone in it does:',
    );
    for (const { who, email } of signIn) log.log(`  ${email}  ${who}`);
  } finally {
    await prisma.$disconnect();
  }
}

void main();
