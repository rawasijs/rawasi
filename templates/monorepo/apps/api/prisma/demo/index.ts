import { hashPassword } from '@rawasi/server';
import { businessToday } from '@rawasi/shared';
import type { PrismaClient } from '../../src/generated/prisma';
import { fillPeople } from './people';
// rawasi:feature organizations
import { fillOrganizations } from './organizations';
// rawasi:end organizations
// rawasi:feature places
import { demoPlaces, type DemoPlaces } from './places';
// rawasi:end places
// rawasi:feature cms
import { fillSite } from './site';
// rawasi:end cms
// rawasi:feature marketing
import { fillMarketing } from './marketing';
// rawasi:end marketing
// rawasi:feature follow-ups
// rawasi:feature cms
import { fillSiteFollowUps } from './site-follow-ups';
// rawasi:end cms
// rawasi:end follow-ups
// rawasi:feature payment-links
import { fillPaymentLinks } from './payment-links';
// rawasi:end payment-links
// rawasi:feature approvals
import { fillApprovals } from './approvals';
// rawasi:end approvals
// rawasi:demo-imports — `pnpm rawasi make:module` adds each module's above this line

/** What every part of the made-up data is made with. */
export interface Demo {
  prisma: PrismaClient;
  /** Its instants are counted from here, its civil dates from today in the Kingdom. */
  now: Date;
  today: string;
  /** The administrator the seed made (ADMIN_EMAIL). */
  adminEmail: string;
  /** Everyone's password, hashed once. */
  passwordHash: string;
  // rawasi:feature places
  /** The cities and countries of the database, to put a record in: `places.city(faker).id`. */
  places: DemoPlaces;
  // rawasi:end places
}

/** Someone in it to sign in as, and what they are there. */
export interface SignIn {
  email: string;
  who: string;
}

/**
 * Made-up data in Arabic (@rawasi/seed): the same people and companies every time. Each part adds
 * only what is not there, from a faker of its own: running it again adds nothing twice, with a
 * feature or a module added since too. `make:module` gives each module a part, in `modules/`.
 * Answers with someone of each kind to sign in as.
 */
export async function fillDemo(given: {
  prisma: PrismaClient;
  now: Date;
  adminEmail: string;
  password: string;
}): Promise<{ signIn: SignIn[] }> {
  const { prisma, now } = given;
  const demo: Demo = {
    prisma,
    now,
    today: businessToday(now),
    adminEmail: given.adminEmail.trim().toLowerCase(),
    passwordHash: await hashPassword(given.password),
    // rawasi:feature places
    places: await demoPlaces(prisma),
    // rawasi:end places
  };
  const signIn = await fillPeople(demo);
  // rawasi:feature organizations
  signIn.push(...(await fillOrganizations(demo)));
  // rawasi:end organizations
  // rawasi:feature cms
  await fillSite(demo);
  // rawasi:end cms
  // rawasi:feature marketing
  await fillMarketing(demo);
  // rawasi:end marketing
  // rawasi:feature follow-ups
  // rawasi:feature cms
  // After whatever writes a message.
  await fillSiteFollowUps(demo);
  // rawasi:end cms
  // rawasi:end follow-ups
  // rawasi:feature payment-links
  await fillPaymentLinks(demo);
  // rawasi:end payment-links
  // rawasi:feature approvals
  await fillApprovals(demo);
  // rawasi:end approvals
  // rawasi:demo-parts — `pnpm rawasi make:module` adds each module's above this line
  return { signIn };
}
