import { Injectable } from '@nestjs/common';
import { PrismaService, type Db } from '../../database/prisma.service';
import type {
  AttachmentRow,
  IAttachmentsRepository,
  NewAttachment,
} from './interfaces/attachments.repository.interface';

const SELECT = {
  id: true,
  entityType: true,
  entityId: true,
  fileName: true,
  contentType: true,
  size: true,
  storageKey: true,
  createdAt: true,
  uploadedBy: { select: { id: true, name: true } },
} as const;

@Injectable()
export class AttachmentsRepository implements IAttachmentsRepository {
  constructor(private readonly prisma: PrismaService) {}

  list(
    // rawasi:feature organizations
    organizationId: string,
    // rawasi:end organizations
    entityType: string,
    entityId: string,
  ): Promise<AttachmentRow[]> {
    return this.prisma.attachment.findMany({
      where: {
        // rawasi:feature organizations
        organizationId,
        // rawasi:end organizations
        entityType,
        entityId,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: SELECT,
    });
  }

  findById(
    // rawasi:feature organizations
    organizationId: string,
    // rawasi:end organizations
    id: string,
  ): Promise<AttachmentRow | null> {
    return this.prisma.attachment.findFirst({
      where: {
        id,
        // rawasi:feature organizations
        organizationId,
        // rawasi:end organizations
      },
      select: SELECT,
    });
  }

  count(
    // rawasi:feature organizations
    organizationId: string,
    // rawasi:end organizations
    entityType: string,
    entityId: string,
  ): Promise<number> {
    return this.prisma.attachment.count({
      where: {
        // rawasi:feature organizations
        organizationId,
        // rawasi:end organizations
        entityType,
        entityId,
      },
    });
  }

  create(data: NewAttachment): Promise<AttachmentRow> {
    return this.prisma.attachment.create({ data, select: SELECT });
  }

  async delete(id: string, db: Db = this.prisma): Promise<void> {
    await db.attachment.delete({ where: { id } });
  }
}
