import type { AttachmentDto, AttachmentTargetDto } from '../dto/attachment.dto';

export const ATTACHMENTS_SERVICE = Symbol('ATTACHMENTS_SERVICE');
/** Where the files' bytes are kept (`STORAGE_DRIVER`). */
export const ATTACHMENTS_STORAGE = Symbol('ATTACHMENTS_STORAGE');

/** A file as multer hands it over (`FileInterceptor`). */
export interface UploadedFileData {
  buffer: Buffer;
  originalname: string;
  size: number;
}

export interface AttachmentFile {
  name: string;
  mime: string;
  body: Uint8Array;
}

export interface IAttachmentsService {
  list(
    // rawasi:feature organizations
    organizationId: string,
    // rawasi:end organizations
    target: AttachmentTargetDto,
  ): Promise<AttachmentDto[]>;
  upload(
    // rawasi:feature organizations
    organizationId: string,
    // rawasi:end organizations
    uploadedById: string | null,
    target: AttachmentTargetDto,
    file: UploadedFileData | undefined,
  ): Promise<AttachmentDto>;
  file(
    // rawasi:feature organizations
    organizationId: string,
    // rawasi:end organizations
    id: string,
  ): Promise<AttachmentFile>;
  remove(
    // rawasi:feature organizations
    organizationId: string,
    // rawasi:end organizations
    id: string,
  ): Promise<void>;
}
