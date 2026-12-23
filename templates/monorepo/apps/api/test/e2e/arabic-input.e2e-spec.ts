import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { compareArabic, searchKey } from '@rawasi/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { engine } from '../../src/database/engine';
import { PrismaClient } from '../../src/generated/prisma';
import {
  bearer,
  createTestApp,
  PASSWORD,
  resetDatabase,
  tokenFor,
  type ErrorBody,
} from './harness';

type User = { id: string; name: string; email: string };
type Page<T> = { data: T[]; meta: { total: number; page: number } };
const URL = '/api/v1/platform/users';

/** Names as people type them: found in every spelling and in either language, cleaned to be kept. */
describe('Arabic search and input', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let admin: string;
  const http = () => request(app.getHttpServer());
  const names = async (search: string) =>
    (
      (await http().get(URL).query({ search }).set(bearer(admin)).expect(200)).body as Page<User>
    ).data
      .map((u) => u.name)
      .sort();

  beforeAll(async () => {
    await resetDatabase(prisma);
    app = await createTestApp();
    admin = await tokenFor(app, prisma, 'admin@example.com');
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('keeps a name without the direction marks pasted with it', async () => {
    const res = await http()
      .post(URL)
      .set(bearer(admin))
      .send({
        email: 'ahmad@example.com',
        name: '\u202bأحمد العُتَيْبي\u202c\u200f ',
        password: PASSWORD,
      })
      .expect(201);
    expect((res.body as User).name).toBe('أحمد العُتَيْبي');
    await http()
      .post(URL)
      .set(bearer(admin))
      .send({ email: 'sara@example.com', name: 'سارة القحطاني', password: PASSWORD })
      .expect(201);
  });

  it('finds a name however it is spelled', async () => {
    for (const typed of ['احمد', 'أحمد', 'عتيبي', 'العتيبى', 'احمد العتيبي', 'أَحْمَد'])
      expect(await names(typed), typed).toEqual(['أحمد العُتَيْبي']);
    expect(await names('ساره')).toEqual(['سارة القحطاني']);
    expect(await names('القحطانى')).toEqual(['سارة القحطاني']);
    expect(await names('AHMAD@')).toEqual(['أحمد العُتَيْبي']);
  });

  it('finds a name written in the other language', async () => {
    await http()
      .post(URL)
      .set(bearer(admin))
      .send({ email: 'k@example.com', name: 'Khalid Al-Otaibi', password: PASSWORD })
      .expect(201);
    for (const typed of ['Ahmed', 'ahmad', 'Ahmed Alotaibi', 'otaibi ahmad'])
      expect(await names(typed), typed).toEqual(['أحمد العُتَيْبي']);
    for (const typed of ['Sara', 'sarah', 'Al Qahtani', 'qahtany'])
      expect(await names(typed), typed).toEqual(['سارة القحطاني']);
    for (const typed of ['خالد', 'خالد العتيبي', 'khaled', 'خال'])
      expect(await names(typed), typed).toEqual(['Khalid Al-Otaibi']);
    expect(await names('العتيبي')).toEqual(['Khalid Al-Otaibi', 'أحمد العُتَيْبي']);
    // Every word typed, and nobody for what is in no name.
    for (const typed of ['Ahmed Alqahtani', 'خالد القحطاني', 'Иван', '😀'])
      expect(await names(typed), typed).toEqual([]);
  });

  it('sees an email with a mark pasted after it as the one already kept', async () => {
    const res = await http()
      .post(URL)
      .set(bearer(admin))
      .send({ email: 'ahmad@example.com\u200f', name: 'أحمد', password: PASSWORD })
      .expect(409);
    expect((res.body as ErrorBody).errors[0]?.code).toBe('USER_EMAIL_TAKEN');
  });

  it('lists names in Arabic order, from the database', async () => {
    for (const [i, name] of [
      'إبراهيم',
      'ابراهيم',
      'احمد',
      'آمنة',
      'Zaid',
      'adam',
      'فريق 10',
      'فريق 9',
    ].entries())
      await http()
        .post(URL)
        .set(bearer(admin))
        .send({ email: `order${i}@example.com`, name, password: PASSWORD })
        .expect(201);
    const names = (
      (await http().get(`${URL}/lookup`).query({ limit: 100 }).set(bearer(admin)).expect(200))
        .body as Page<{ name: string }>
    ).data.map((u) => u.name);
    // The alef forms together: what a plain sort gets wrong.
    expect(Math.abs(names.indexOf('احمد') - names.indexOf('أحمد العُتَيْبي'))).toBe(1);
    if (engine() === 'mysql') {
      // By the letters (`byName`): no numbers read as numbers, and Latin names first.
      expect(names.map(searchKey)).toEqual(names.map(searchKey).sort());
      return;
    }
    // PostgreSQL's rawasi_ar is an Arabic reader's order: 9 before 10, Arabic before Latin.
    expect(names).toEqual([...names].sort(compareArabic));
    expect(names.indexOf('فريق 9')).toBeLessThan(names.indexOf('فريق 10'));
  });

  it('reads Arabic digits in numbers: a page asked as ٢', async () => {
    const res = await http()
      .get(URL)
      .query({ page: '١', limit: '٢' })
      .set(bearer(admin))
      .expect(200);
    expect((res.body as Page<User>).meta.page).toBe(1);
    expect((res.body as Page<User>).data).toHaveLength(2);
  });
});
