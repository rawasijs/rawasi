// pnpm db:seed — idempotent: run it any number of times.
// Creates the roles every installation starts with and the first administrator.
import { Logger } from '@nestjs/common';
import { PrismaClient } from '../src/generated/prisma';
import { hashPassword } from '@rawasi/server';
import { PERMISSION_KEYS } from '../src/common/permissions';

const ROLES = [
  {
    name: 'Administrator',
    description: 'Everything',
    permissions: [...PERMISSION_KEYS],
    isDefault: false,
  },
  {
    name: 'Viewer',
    description: 'Sees everything; changes nothing but their own subscription',
    permissions: [...PERMISSION_KEYS.filter((k) => k.endsWith(':view')), 'subscriptions:update'],
    isDefault: true,
  },
];

async function main() {
  const prisma = new PrismaClient();
  try {
    for (const role of ROLES) {
      await prisma.role.upsert({
        where: { name: role.name },
        create: role,
        // New permission keys reach the administrator on every run; other roles keep their edits.
        update: role.name === 'Administrator' ? { permissions: role.permissions } : {},
      });
    }
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;
    if (!email || !password) {
      new Logger('Seed').warn('ADMIN_EMAIL / ADMIN_PASSWORD not set: no administrator created');
      return;
    }
    const admin = await prisma.role.findUniqueOrThrow({ where: { name: 'Administrator' } });
    await prisma.user.upsert({
      where: { email },
      create: {
        email,
        name: 'Administrator',
        passwordHash: await hashPassword(password),
        isAdmin: true,
        roleId: admin.id,
      },
      update: {},
    });
  } finally {
    await prisma.$disconnect();
  }
}

void main();
