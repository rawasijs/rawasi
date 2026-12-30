import type { Prisma } from '../../../../generated/prisma';
import type { Db } from '../../../../database/prisma.service';

export const CMS_SHARED_SECTIONS_REPOSITORY = Symbol('CMS_SHARED_SECTIONS_REPOSITORY');

export interface SharedSectionRow {
  id: string;
  name: string;
  locale: string;
  block: Prisma.JsonValue;
  version: number;
  updatedBy: { id: string; name: string } | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SharedSectionData {
  name: string;
  locale: string;
  block: Prisma.InputJsonValue;
  mediaIds: string[];
  links: string[];
  uses: string[];
  updatedById: string | null;
}

export interface ICmsSharedSectionsRepository {
  findPage(
    q: { search?: string; locale?: string; skip: number; take: number },
    db?: Db,
  ): Promise<{ rows: SharedSectionRow[]; total: number }>;
  lookup(
    q: { search?: string; locale?: string; skip: number; take: number; ids: string[] },
    db?: Db,
  ): Promise<{ rows: { id: string; name: string; locale: string }[]; total: number }>;
  findById(id: string, db?: Db): Promise<SharedSectionRow | null>;
  create(data: SharedSectionData, db?: Db): Promise<{ id: string }>;
  /** Saves it while it is at `version`; false when someone else saved it first. */
  updateIfVersion(
    id: string,
    version: number,
    data: Partial<SharedSectionData>,
    db?: Db,
  ): Promise<boolean>;
  delete(id: string, db?: Db): Promise<void>;
}
