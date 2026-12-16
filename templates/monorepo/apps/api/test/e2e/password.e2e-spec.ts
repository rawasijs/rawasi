import type { INestApplication } from '@nestjs/common';
import { PrismaClient } from '../../src/generated/prisma';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  addPerson,
  bearer,
  createTestApp,
  PASSWORD,
  resetDatabase,
  sent,
  signIn,
  type ErrorBody,
} from './harness';

const codeIn = (text: string) => /\b(\d{6})\b/.exec(text)?.[1];

describe('passwords', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let viewerRole: string;
  const http = () => request(app.getHttpServer());
  const codeOf = (res: { body: unknown }) => (res.body as ErrorBody).errors[0]!.code;

  beforeAll(async () => {
    viewerRole = (await resetDatabase(prisma)).roles.viewer.id;
    app = await createTestApp();
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('resets by a code sent to the email, and signs out everywhere', async () => {
    await addPerson(prisma, 'sara@example.com', viewerRole);
    const before = await signIn(app, 'sara@example.com');
    await http()
      .post('/api/v1/auth/password/forgot')
      .send({ email: ' Sara@Example.com ' })
      .expect(202);
    const email = (await sent(app)).emails.at(-1)!;
    expect(email.to).toBe('sara@example.com');
    const code = codeIn(email.text)!;
    expect(code).toMatch(/^\d{6}$/);

    await http()
      .post('/api/v1/auth/password/reset')
      .send({ email: 'sara@example.com', code, password: 'a-brand-new-passphrase' })
      .expect(204);
    await http().get('/api/v1/auth/me').set(bearer(before.accessToken)).expect(401);
    await http()
      .post('/api/v1/auth/login')
      .send({ email: 'sara@example.com', password: PASSWORD })
      .expect(401);
    await http()
      .post('/api/v1/auth/login')
      .send({ email: 'sara@example.com', password: 'a-brand-new-passphrase' })
      .expect(200);
    // A code works once.
    const again = await http()
      .post('/api/v1/auth/password/reset')
      .send({ email: 'sara@example.com', code, password: 'yet-another-passphrase' })
      .expect(400);
    expect(codeOf(again)).toBe('OTP_INVALID');
  });

  it('resets by a code sent to the mobile', async () => {
    await addPerson(prisma, 'majed@example.com', viewerRole, { mobile: '+966551234567' });
    await http().post('/api/v1/auth/password/forgot').send({ mobile: '0551234567' }).expect(202);
    const sms = (await sent(app)).sms.at(-1)!;
    expect(sms.to).toBe('+966551234567');
    await http()
      .post('/api/v1/auth/password/reset')
      // Typed with Arabic-Indic digits, as an Arabic keyboard does.
      .send({
        mobile: '055 123 4567',
        code: codeIn(sms.body)!.replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]!),
        password: 'a-brand-new-passphrase',
      })
      .expect(204);
  });

  it('answers the same for an account that does not exist, and sends nothing', async () => {
    const before = (await sent(app)).emails.length;
    await http()
      .post('/api/v1/auth/password/forgot')
      .send({ email: 'nobody@example.com' })
      .expect(202);
    expect((await sent(app)).emails).toHaveLength(before);
  });

  it('refuses a wrong code, and a body with neither email nor mobile', async () => {
    const wrong = await http()
      .post('/api/v1/auth/password/reset')
      .send({ email: 'viewer@example.com', code: '000000', password: 'a-brand-new-passphrase' })
      .expect(400);
    expect(codeOf(wrong)).toBe('OTP_INVALID');
    const empty = await http().post('/api/v1/auth/password/forgot').send({}).expect(400);
    expect((empty.body as ErrorBody).errors.map((e) => e.field)).toEqual(
      expect.arrayContaining(['email', 'mobile']),
    );
    await http()
      .post('/api/v1/auth/password/reset')
      .send({ email: 'viewer@example.com', code: '12', password: 'short' })
      .expect(400);
  });

  it('changes my password with the current one, and signs out my other devices', async () => {
    await addPerson(prisma, 'noura@example.com', viewerRole);
    const other = await signIn(app, 'noura@example.com');
    const here = await signIn(app, 'noura@example.com');

    const wrong = await http()
      .post('/api/v1/auth/password/change')
      .set(bearer(here.accessToken))
      .send({ currentPassword: 'not-it', newPassword: 'a-brand-new-passphrase' })
      .expect(400);
    expect(codeOf(wrong)).toBe('CURRENT_PASSWORD_WRONG');
    await http().get('/api/v1/auth/me').set(bearer(here.accessToken)).expect(200);

    await http()
      .post('/api/v1/auth/password/change')
      .set(bearer(here.accessToken))
      .send({ currentPassword: PASSWORD, newPassword: 'a-brand-new-passphrase' })
      .expect(204);
    await http().get('/api/v1/auth/me').set(bearer(here.accessToken)).expect(200);
    await http().get('/api/v1/auth/me').set(bearer(other.accessToken)).expect(401);
    await http()
      .post('/api/v1/auth/login')
      .send({ email: 'noura@example.com', password: 'a-brand-new-passphrase' })
      .expect(200);
  });

  it('needs a token and a long enough password to change it', async () => {
    await http()
      .post('/api/v1/auth/password/change')
      .send({ currentPassword: PASSWORD, newPassword: 'a-brand-new-passphrase' })
      .expect(401);
    const s = await signIn(app, 'viewer@example.com');
    await http()
      .post('/api/v1/auth/password/change')
      .set(bearer(s.accessToken))
      .send({ currentPassword: PASSWORD, newPassword: 'short' })
      .expect(400);
  });
});
