import type { INestApplication } from '@nestjs/common';
import { PrismaClient } from '../../src/generated/prisma';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bearer, createTestApp, resetDatabase, tokenFor, type ErrorBody } from './harness';

type Team = {
  id: string;
  name: string;
  membersCount: number;
  leads: { membershipId: string; name: string }[];
};
type TeamMember = { membershipId: string; userId: string; name: string; isLead: boolean };
type Page<T> = { data: T[]; meta: { total: number; limit: number } };
const URL = '/api/v1/teams';

/** An organization's teams (`/teams`) and who is in each. */
describe('teams', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let seed: Awaited<ReturnType<typeof resetDatabase>>;
  let owner: string;
  let viewer: string;
  let other: string;
  let viewerMembership: string;
  let otherMembership: string;
  const http = () => request(app.getHttpServer());
  const code = (res: { body: unknown }) => (res.body as ErrorBody).errors[0]!.code;

  beforeAll(async () => {
    seed = await resetDatabase(prisma);
    app = await createTestApp();
    owner = await tokenFor(app, prisma, 'admin@example.com');
    viewer = await tokenFor(app, prisma, 'viewer@example.com');
    other = await tokenFor(app, prisma, 'other@example.com');
    viewerMembership = (
      await prisma.membership.findFirstOrThrow({ where: { userId: seed.users.viewer.id } })
    ).id;
    otherMembership = (
      await prisma.membership.findFirstOrThrow({ where: { userId: seed.users.other.id } })
    ).id;
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('creates teams, one name each in an organization, and lists them', async () => {
    await http().post(URL).set(bearer(viewer)).send({ name: 'Riyadh branch' }).expect(403);
    const riyadh = (
      await http()
        .post(URL)
        .set(bearer(owner))
        .send({ name: ' Riyadh branch ', description: 'Sales' })
        .expect(201)
    ).body as Team;
    expect(riyadh).toMatchObject({ name: 'Riyadh branch', membersCount: 0, leads: [] });
    expect(
      code(await http().post(URL).set(bearer(owner)).send({ name: 'riyadh branch' }).expect(409)),
    ).toBe('TEAM_NAME_TAKEN');
    // Another organization may have a team of that name, and never sees this one.
    await http()
      .post(URL)
      .set(bearer(other, seed.other.id))
      .send({ name: 'Riyadh branch' })
      .expect(201);
    const mine = (await http().get(URL).set(bearer(viewer)).expect(200)).body as Page<Team>;
    expect(mine.meta.total).toBe(1);
    await http().get(`${URL}/${riyadh.id}`).set(bearer(other, seed.other.id)).expect(404);
    const picker = (await http().get(`${URL}/lookup?search=riy`).set(bearer(viewer)).expect(200))
      .body as Page<{ id: string; name: string }>;
    expect(picker.meta.limit).toBe(15);
    expect(picker.data).toEqual([{ id: riyadh.id, name: 'Riyadh branch' }]);
    await http().post(URL).set(bearer(owner)).send({ name: 'X' }).expect(400);
    await http().get(URL).expect(401);
  });

  it('puts members in a team, leads first, members of this organization only', async () => {
    const team = (
      await http().post(URL).set(bearer(owner)).send({ name: 'Jeddah branch' }).expect(201)
    ).body as Team;
    const added = (
      await http()
        .post(`${URL}/${team.id}/members`)
        .set(bearer(owner))
        .send({ membershipId: viewerMembership, isLead: true })
        .expect(201)
    ).body as TeamMember;
    expect(added).toMatchObject({ userId: seed.users.viewer.id, isLead: true });
    expect(
      code(
        await http()
          .post(`${URL}/${team.id}/members`)
          .set(bearer(owner))
          .send({ membershipId: viewerMembership })
          .expect(409),
      ),
    ).toBe('ALREADY_EXISTS');
    const outsider = await http()
      .post(`${URL}/${team.id}/members`)
      .set(bearer(owner))
      .send({ membershipId: otherMembership })
      .expect(400);
    expect((outsider.body as ErrorBody).errors[0]).toMatchObject({ field: 'membershipId' });
    const adminMembership = (
      await prisma.membership.findFirstOrThrow({ where: { userId: seed.users.admin.id } })
    ).id;
    await http()
      .post(`${URL}/${team.id}/members`)
      .set(bearer(owner))
      .send({ membershipId: adminMembership })
      .expect(201);

    const members = (await http().get(`${URL}/${team.id}/members`).set(bearer(viewer)).expect(200))
      .body as Page<TeamMember>;
    expect(members.data.map((m) => [m.name, m.isLead])).toEqual([
      ['viewer', true],
      ['admin', false],
    ]);
    // Its members are found by name, in the other language too («فيور» for "viewer").
    const found = (
      await http()
        .get(`${URL}/${team.id}/members`)
        .query({ search: 'فيور' })
        .set(bearer(viewer))
        .expect(200)
    ).body as Page<TeamMember>;
    expect(found.data.map((m) => m.name)).toEqual(['viewer']);
    const shown = (await http().get(`${URL}/${team.id}`).set(bearer(viewer)).expect(200))
      .body as Team;
    expect(shown).toMatchObject({ membersCount: 2, leads: [{ name: 'viewer' }] });
    // The members list filters by team.
    const inTeam = (
      await http().get(`/api/v1/members?teamId=${team.id}`).set(bearer(viewer)).expect(200)
    ).body as Page<{ email: string; teams: { name: string; isLead: boolean }[] }>;
    expect(inTeam.meta.total).toBe(2);
    expect(inTeam.data.find((m) => m.email === 'viewer@example.com')!.teams).toEqual([
      expect.objectContaining({ name: 'Jeddah branch', isLead: true }),
    ]);
  });

  it('changes a lead, takes someone out, and leaving the organization takes them out of its teams', async () => {
    const team = (
      await http().post(URL).set(bearer(owner)).send({ name: 'Dammam branch' }).expect(201)
    ).body as Team;
    await http()
      .post(`${URL}/${team.id}/members`)
      .set(bearer(owner))
      .send({ membershipId: viewerMembership })
      .expect(201);
    const lead = (
      await http()
        .patch(`${URL}/${team.id}/members/${viewerMembership}`)
        .set(bearer(owner))
        .send({ isLead: true })
        .expect(200)
    ).body as TeamMember;
    expect(lead.isLead).toBe(true);
    await http()
      .patch(`${URL}/${team.id}/members/${otherMembership}`)
      .set(bearer(owner))
      .send({ isLead: true })
      .expect(404);
    await http()
      .delete(`${URL}/${team.id}/members/${viewerMembership}`)
      .set(bearer(owner))
      .expect(204);
    await http()
      .delete(`${URL}/${team.id}/members/${viewerMembership}`)
      .set(bearer(owner))
      .expect(404);

    await http()
      .post(`${URL}/${team.id}/members`)
      .set(bearer(owner))
      .send({ membershipId: viewerMembership })
      .expect(201);
    await http()
      .delete(`/api/v1/organizations/${seed.organization.id}/membership`)
      .set(bearer(viewer))
      .expect(204);
    expect(
      (await http().get(`${URL}/${team.id}`).set(bearer(owner)).expect(200)).body,
    ).toMatchObject({
      membersCount: 0,
    });
  });

  it('renames and deletes a team, its members staying in the organization', async () => {
    const team = (await http().post(URL).set(bearer(owner)).send({ name: 'Old name' }).expect(201))
      .body as Team;
    await http()
      .patch(`${URL}/${team.id}`)
      .set(bearer(owner))
      .send({ name: 'New name' })
      .expect(200);
    await http().patch(`${URL}/${team.id}`).set(bearer(owner)).send({ name: null }).expect(400);
    await http()
      .patch(`${URL}/${team.id}`)
      .set(bearer(other, seed.other.id))
      .send({ name: 'Theirs' })
      .expect(404);
    await http().delete(`${URL}/${team.id}`).set(bearer(owner)).expect(204);
    await http().delete(`${URL}/${team.id}`).set(bearer(owner)).expect(404);
    expect(await prisma.membership.count({ where: { organizationId: seed.organization.id } })).toBe(
      2,
    );
  });
});
