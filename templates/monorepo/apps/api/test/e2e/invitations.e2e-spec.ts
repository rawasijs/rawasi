import type { INestApplication } from '@nestjs/common';
import { PrismaClient } from '../../src/generated/prisma';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bearer, createTestApp, resetDatabase, sent, tokenFor, type ErrorBody } from './harness';

interface Invitation {
  id: string;
  email: string;
  role: { id: string; name: string } | null;
  invitedBy: { id: string; name: string } | null;
  sentAt: string | null;
  expired: boolean;
}

describe('invitations', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let admin: string;
  let viewer: string;
  let viewerRole: string;
  const http = () => request(app.getHttpServer());
  const codeOf = (res: { body: unknown }) => (res.body as ErrorBody).errors[0]!.code;
  /** The token in the last invitation email's link (`/invite#<token>`). */
  const lastToken = async () => /\/invite#(\S+)/.exec((await sent(app)).emails.at(-1)!.text)![1]!;
  const invite = (body: object, token = admin) =>
    http().post('/api/v1/invitations').set(bearer(token)).send(body);

  beforeAll(async () => {
    viewerRole = (await resetDatabase(prisma)).roles.viewer.id;
    app = await createTestApp();
    admin = await tokenFor(app, prisma, 'admin@example.com');
    viewer = await tokenFor(app, prisma, 'viewer@example.com');
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('emails a link; accepting it adds the person with the role, and they sign in', async () => {
    const res = await invite({ email: ' Reem@Example.com ', roleId: viewerRole }).expect(201);
    const inv = res.body as Invitation;
    expect(inv).toMatchObject({
      email: 'reem@example.com',
      role: { id: viewerRole },
      invitedBy: { name: 'admin' },
      expired: false,
    });
    expect(inv.sentAt).not.toBeNull();
    const email = (await sent(app)).emails.at(-1)!;
    expect(email.to).toBe('reem@example.com');
    expect(email.text).toContain('http://localhost:5173/invite#inv_');
    const token = await lastToken();

    const preview = await http().post('/api/v1/invitations/preview').send({ token }).expect(200);
    expect(preview.body).toMatchObject({ email: 'reem@example.com' });

    await http()
      .post('/api/v1/invitations/accept')
      .send({ token, name: 'ريم', password: 'reem-long-passphrase', mobile: '0559876543' })
      .expect(201, { email: 'reem@example.com' });
    const person = await prisma.user.findUniqueOrThrow({ where: { email: 'reem@example.com' } });
    expect(person).toMatchObject({ name: 'ريم', roleId: viewerRole, mobile: '+966559876543' });
    await http()
      .post('/api/v1/auth/login')
      .send({ email: 'reem@example.com', password: 'reem-long-passphrase' })
      .expect(200);

    // The link works once, and the invitation is gone from the list.
    expect(
      codeOf(await http().post('/api/v1/invitations/preview').send({ token }).expect(404)),
    ).toBe('INVITATION_INVALID');
    const list = await http().get('/api/v1/invitations').set(bearer(admin)).expect(200);
    expect((list.body as { data: Invitation[] }).data.map((i) => i.email)).not.toContain(
      'reem@example.com',
    );
  });

  it('lists, resends (the old link stops working) and cancels', async () => {
    const inv = (await invite({ email: 'sami@example.com' }).expect(201)).body as Invitation;
    const first = await lastToken();
    const list = await http()
      .get('/api/v1/invitations?search=sami')
      .set(bearer(viewer))
      .expect(200);
    expect(list.body).toMatchObject({ meta: { total: 1 }, data: [{ id: inv.id, role: null }] });

    await http().post(`/api/v1/invitations/${inv.id}/resend`).set(bearer(admin)).expect(200);
    const second = await lastToken();
    expect(second).not.toBe(first);
    await http().post('/api/v1/invitations/preview').send({ token: first }).expect(404);
    await http().post('/api/v1/invitations/preview').send({ token: second }).expect(200);

    await http().delete(`/api/v1/invitations/${inv.id}`).set(bearer(admin)).expect(204);
    await http().post('/api/v1/invitations/preview').send({ token: second }).expect(404);
    await http().delete(`/api/v1/invitations/${inv.id}`).set(bearer(admin)).expect(404);
    await http()
      .post('/api/v1/invitations/00000000-0000-4000-8000-000000000000/resend')
      .set(bearer(admin))
      .expect(404);
  });

  it('refuses someone who already signs in, and an unknown role', async () => {
    expect(codeOf(await invite({ email: 'viewer@example.com' }).expect(409))).toBe(
      'USER_EMAIL_TAKEN',
    );
    await invite({ email: 'x@example.com', roleId: '00000000-0000-4000-8000-000000000000' }).expect(
      400,
    );
    await invite({ email: 'not-an-email' }).expect(400);
  });

  it('refuses an expired link and a taken mobile', async () => {
    await invite({ email: 'tala@example.com' }).expect(201);
    const token = await lastToken();
    await prisma.user.update({
      where: { email: 'viewer@example.com' },
      data: { mobile: '+966551112222' },
    });
    expect(
      codeOf(
        await http()
          .post('/api/v1/invitations/accept')
          .send({ token, name: 'Tala', password: 'tala-long-passphrase', mobile: '0551112222' })
          .expect(409),
      ),
    ).toBe('USER_MOBILE_TAKEN');
    await prisma.invitation.update({
      where: { email: 'tala@example.com' },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    expect(
      codeOf(
        await http()
          .post('/api/v1/invitations/accept')
          .send({ token, name: 'Tala', password: 'tala-long-passphrase' })
          .expect(404),
      ),
    ).toBe('INVITATION_INVALID');
    const list = await http().get('/api/v1/invitations?search=tala').set(bearer(admin)).expect(200);
    expect((list.body as { data: Invitation[] }).data[0]!.expired).toBe(true);
  });

  it('needs users:create to invite and users:view to list', async () => {
    await invite({ email: 'y@example.com' }, viewer).expect(403);
    await http().get('/api/v1/invitations').expect(401);
    await http().post('/api/v1/invitations').send({ email: 'y@example.com' }).expect(401);
    await http()
      .post('/api/v1/invitations/accept')
      .send({ token: 'short', name: 'A', password: 'x' })
      .expect(400);
  });
});
