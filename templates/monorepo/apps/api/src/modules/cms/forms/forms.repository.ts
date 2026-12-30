import { Injectable } from '@nestjs/common';
import { searchKey } from '@rawasi/shared';
import { byName } from '../../../database/engine';
import { PrismaService, type Db } from '../../../database/prisma.service';
import { Prisma } from '../../../generated/prisma';
import { asJson } from '../common/content';
import { bothTexts } from '../common/localized';
import { readOptions } from '../options/options';
import { SETTINGS_ID } from '../settings/settings.repository';
import type { FormData, ICmsFormsRepository } from './interfaces/forms.repository.interface';

const read = {
  omit: { searchText: true },
  include: { _count: { select: { messages: true } } },
} as const;
type Row = Prisma.CmsFormGetPayload<typeof read>;
const toRow = ({ _count, ...form }: Row) => ({ ...form, messagesCount: _count.messages });

const where = (search?: string): Prisma.CmsFormWhereInput =>
  search ? { searchText: { contains: searchKey(search) } } : {};

/** The columns of what was given: one left out is not touched. */
const columns = (d: Partial<FormData>) => ({
  ...(d.name !== undefined ? { name: d.name } : {}),
  ...(d.title !== undefined ? { title: d.title ? bothTexts(d.title) : Prisma.DbNull } : {}),
  ...(d.fields !== undefined ? { fields: asJson(d.fields) } : {}),
  ...(d.button !== undefined ? { button: bothTexts(d.button) } : {}),
  ...(d.thanks !== undefined ? { thanks: bothTexts(d.thanks) } : {}),
  ...(d.notifyEmails !== undefined ? { notifyEmails: d.notifyEmails } : {}),
});

@Injectable()
export class CmsFormsRepository implements ICmsFormsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(q: { search?: string; skip: number; take: number }, db: Db = this.prisma) {
    const [rows, total] = await Promise.all([
      db.cmsForm.findMany({
        where: where(q.search),
        ...read,
        orderBy: [...byName(), { id: 'asc' }],
        skip: q.skip,
        take: q.take,
      }),
      db.cmsForm.count({ where: where(q.search) }),
    ]);
    return { rows: rows.map(toRow), total };
  }

  async lookup(
    q: { search?: string; skip: number; take: number; ids: string[] },
    db: Db = this.prisma,
  ) {
    const select = { id: true, name: true } as const;
    const [rows, total, pinned] = await Promise.all([
      db.cmsForm.findMany({
        where: where(q.search),
        select,
        orderBy: [...byName(), { id: 'asc' }],
        skip: q.skip,
        take: q.take,
      }),
      db.cmsForm.count({ where: where(q.search) }),
      q.skip === 0 && q.ids.length > 0
        ? db.cmsForm.findMany({ where: { id: { in: q.ids } }, select })
        : Promise.resolve([]),
    ]);
    const pinnedIds = new Set(pinned.map((f) => f.id));
    return { rows: [...pinned, ...rows.filter((f) => !pinnedIds.has(f.id))], total };
  }

  async findById(id: string, db: Db = this.prisma) {
    const row = await db.cmsForm.findUnique({ where: { id }, ...read });
    return row && toRow(row);
  }

  async findMany(ids: readonly string[], db: Db = this.prisma) {
    if (ids.length === 0) return [];
    return (await db.cmsForm.findMany({ where: { id: { in: [...ids] } }, ...read })).map(toRow);
  }

  create({ name, button, thanks, ...rest }: FormData, db: Db = this.prisma) {
    return db.cmsForm.create({
      data: { name, button: bothTexts(button), thanks: bothTexts(thanks), ...columns(rest) },
      select: { id: true },
    });
  }

  async update(id: string, data: Partial<FormData>, db: Db = this.prisma) {
    await db.cmsForm.update({ where: { id }, data: columns(data) });
  }

  async delete(id: string, db: Db = this.prisma) {
    await db.cmsForm.delete({ where: { id } });
  }

  async contactId(db: Db = this.prisma) {
    const settings = await db.cmsSettings.findUnique({
      where: { id: SETTINGS_ID },
      select: { options: true },
    });
    return readOptions(settings?.options).contact.formId;
  }
}
