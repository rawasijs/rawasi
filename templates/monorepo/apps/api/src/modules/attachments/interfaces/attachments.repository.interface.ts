import type { Db } from '../../../database/prisma.service';
import type { AttachmentDto } from '../dto/attachment.dto';

export const ATTACHMENTS_REPOSITORY = Symbol('ATTACHMENTS_REPOSITORY');

export interface AttachmentRow extends AttachmentDto {
  storageKey: string;
}

export interface NewAttachment {
  // rawasi:feature organizations
  organizationId: string;
  // rawasi:end organizations
  entityType: string;
  entityId: string;
  fileName: string;
  contentType: string;
  size: number;
  storageKey: string;
  uploadedById: string | null;
}

/** With organizations, every query is inside the one given. */
export interface IAttachmentsRepository {
  list(
    // rawasi:feature organizations
    organizationId: string,
    // rawasi:end organizations
    entityType: string,
    entityId: string,
  ): Promise<AttachmentRow[]>;
  findById(
    // rawasi:feature organizations
    organizationId: string,
    // rawasi:end organizations
    id: string,
  ): Promise<AttachmentRow | null>;
  count(
    // rawasi:feature organizations
    organizationId: string,
    // rawasi:end organizations
    entityType: string,
    entityId: string,
  ): Promise<number>;
  create(data: NewAttachment): Promise<AttachmentRow>;
  delete(id: string, db?: Db): Promise<void>;
}
