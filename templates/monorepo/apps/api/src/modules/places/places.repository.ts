import { Injectable } from '@nestjs/common';
import { searchKey } from '@rawasi/shared';
import { byName } from '../../database/engine';
import { PrismaService, type Db } from '../../database/prisma.service';
import type { IPlacesRepository, PlacesPick } from './interfaces/places.repository.interface';

const named = { id: true, code: true, name: true, nameEn: true } as const;
const matching = (search?: string) =>
  search ? { searchText: { contains: searchKey(search) } } : {};
const page = (q: PlacesPick) => ({
  orderBy: [...byName(), { id: 'asc' as const }],
  skip: q.skip,
  take: q.take,
});

/** The rows already chosen first (on page 1), then those the page found. */
async function pick<Row extends { id: string }>(
  q: PlacesPick,
  found: Promise<Row[]>,
  count: Promise<number>,
  chosen: (id: { in: string[] }) => Promise<Row[]>,
) {
  const [rows, total, pinned] = await Promise.all([
    found,
    count,
    q.skip === 0 && q.ids.length > 0 ? chosen({ in: q.ids }) : [],
  ]);
  const pinnedIds = new Set(pinned.map((r) => r.id));
  return { rows: [...pinned, ...rows.filter((r) => !pinnedIds.has(r.id))], total };
}

/** Read only: `pnpm db:seed` keeps these tables (prisma/places.ts). */
@Injectable()
export class PlacesRepository implements IPlacesRepository {
  constructor(private readonly prisma: PrismaService) {}

  countries(q: PlacesPick, db: Db = this.prisma) {
    const select = { ...named, nationality: true, nationalityEn: true, dialCode: true } as const;
    const where = matching(q.search);
    return pick(
      q,
      db.country.findMany({ where, select, ...page(q) }),
      db.country.count({ where }),
      (id) => db.country.findMany({ where: { id }, select }),
    );
  }

  regions(q: PlacesPick & { countryId?: string }, db: Db = this.prisma) {
    const select = { ...named, countryId: true } as const;
    const where = { ...matching(q.search), countryId: q.countryId };
    return pick(
      q,
      db.region.findMany({ where, select, ...page(q) }),
      db.region.count({ where }),
      (id) => db.region.findMany({ where: { id }, select }),
    );
  }

  governorates(q: PlacesPick & { regionId?: string }, db: Db = this.prisma) {
    const select = { ...named, regionId: true, isRegionSeat: true } as const;
    const where = { ...matching(q.search), regionId: q.regionId };
    return pick(
      q,
      db.governorate.findMany({ where, select, ...page(q) }),
      db.governorate.count({ where }),
      (id) => db.governorate.findMany({ where: { id }, select }),
    );
  }

  async cities(
    q: PlacesPick & { regionId?: string; governorateId?: string },
    db: Db = this.prisma,
  ) {
    const select = {
      ...named,
      regionId: true,
      region: { select: { name: true } },
      governorateId: true,
      lat: true,
      lng: true,
    } as const;
    const where = {
      ...matching(q.search),
      regionId: q.regionId,
      governorateId: q.governorateId,
    };
    const { rows, total } = await pick(
      q,
      db.city.findMany({ where, select, ...page(q) }),
      db.city.count({ where }),
      (id) => db.city.findMany({ where: { id }, select }),
    );
    return { rows: rows.map((r) => ({ ...r, region: r.region.name })), total };
  }
}
