import { HttpStatus, Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { DOCUMENT_TYPES } from '@rawasi/server';
import { storeUpload, UploadRejectedError, type StorageDriver } from '@rawasi/storage';
import { CLOCK, type Clock } from '../../common/clock';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { PERMISSION_CATALOG } from '../../common/permissions';
import { ENV, type Env } from '../../config/env';
import { uploadedName } from '../../common/uploaded-name';
// rawasi:feature audit
import { AUDIT, type IAuditTrail } from '../audit/interfaces/audit-trail.interface';
// rawasi:end audit
import { TRASH, type ITrash } from '../trash/interfaces/trash.interface';
import type { AttachmentDto, AttachmentTargetDto } from './dto/attachment.dto';
import {
  ATTACHMENTS_REPOSITORY,
  type AttachmentRow,
  type IAttachmentsRepository,
} from './interfaces/attachments.repository.interface';
import {
  ATTACHMENTS_STORAGE,
  type AttachmentFile,
  type IAttachmentsService,
  type UploadedFileData,
} from './interfaces/attachments.service.interface';

/** The most files one record keeps. */
export const MAX_ATTACHMENTS = 50;

const shown = ({ storageKey: _key, ...row }: AttachmentRow): AttachmentDto => row;

/** A file name as it is shown: its last segment, no control characters, at most 200 characters. */
export function cleanFileName(name: string): string {
  const last = name.split(/[\\/]/).pop() ?? '';
  // eslint-disable-next-line no-control-regex
  const clean = last.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  // Whole characters: half an emoji is no text to a database.
  return [...(clean || 'file')].slice(-200).join('');
}

/**
 * Files attached to any record of the app (a resource in the permission catalog): PDFs and
 * images, their type read from their bytes, at most MEDIA_MAX_MB each and MAX_ATTACHMENTS per
 * record.
 */
@Injectable()
export class AttachmentsService implements IAttachmentsService, OnModuleInit {
  constructor(
    @Inject(ATTACHMENTS_REPOSITORY) private readonly repo: IAttachmentsRepository,
    @Inject(ATTACHMENTS_STORAGE) private readonly storage: StorageDriver,
    @Inject(ENV) private readonly env: Env,
    @Inject(CLOCK) private readonly now: Clock,
    // rawasi:feature audit
    @Inject(AUDIT) private readonly audit: IAuditTrail,
    // rawasi:end audit
    @Inject(TRASH) private readonly trash: ITrash,
  ) {}

  async list(
    // rawasi:feature organizations
    organizationId: string,
    // rawasi:end organizations
    target: AttachmentTargetDto,
  ): Promise<AttachmentDto[]> {
    const rows = await this.repo.list(
      // rawasi:feature organizations
      organizationId,
      // rawasi:end organizations
      target.entityType,
      target.entityId,
    );
    return rows.map(shown);
  }

  async upload(
    // rawasi:feature organizations
    organizationId: string,
    // rawasi:end organizations
    uploadedById: string | null,
    target: AttachmentTargetDto,
    file: UploadedFileData | undefined,
  ): Promise<AttachmentDto> {
    if (!PERMISSION_CATALOG.some((r) => r.resource === target.entityType))
      throw AppError.of(HttpStatus.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR, 'No such resource', {
        field: 'entityType',
      });
    if (!file?.buffer?.length)
      throw AppError.of(HttpStatus.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR, 'Choose a file', {
        field: 'file',
      });
    const count = await this.repo.count(
      // rawasi:feature organizations
      organizationId,
      // rawasi:end organizations
      target.entityType,
      target.entityId,
    );
    if (count >= MAX_ATTACHMENTS)
      throw AppError.conflict(
        ERROR_CODES.ATTACHMENTS_TOO_MANY,
        `A record keeps at most ${MAX_ATTACHMENTS} files`,
      );
    let stored: Awaited<ReturnType<typeof storeUpload>>;
    try {
      stored = await storeUpload(this.storage, {
        body: new Uint8Array(file.buffer),
        allowedTypes: DOCUMENT_TYPES,
        maxBytes: this.env.MEDIA_MAX_MB * 1024 * 1024,
        keyPrefix: 'attachments',
        now: this.now(),
      });
    } catch (e) {
      if (e instanceof UploadRejectedError)
        throw e.code === 'FILE_TOO_LARGE'
          ? AppError.of(
              HttpStatus.PAYLOAD_TOO_LARGE,
              ERROR_CODES.FILE_TOO_LARGE,
              'The file is too large',
              { field: 'file', meta: e.meta },
            )
          : AppError.of(
              HttpStatus.BAD_REQUEST,
              ERROR_CODES.FILE_TYPE_NOT_ALLOWED,
              'Attach a PDF or an image (JPEG, PNG, WebP, GIF)',
              { field: 'file', meta: e.meta },
            );
      throw e;
    }
    let row: AttachmentRow;
    try {
      row = await this.repo.create({
        // rawasi:feature organizations
        organizationId,
        // rawasi:end organizations
        entityType: target.entityType,
        entityId: target.entityId,
        fileName: cleanFileName(uploadedName(file.originalname)),
        contentType: stored.mime,
        size: stored.size,
        storageKey: stored.key,
        uploadedById,
      });
    } catch (e) {
      // No row, no file: nothing is left in storage that the app does not know.
      await this.storage.delete(stored.key);
      throw e;
    }
    // rawasi:feature audit
    await this.audit.record({
      entityType: target.entityType,
      entityId: target.entityId,
      action: 'custom',
      description: `+ ${row.fileName}`,
      metadata: { attachmentId: row.id },
      // rawasi:feature organizations
      scopeId: organizationId,
      // rawasi:end organizations
    });
    // rawasi:end audit
    return shown(row);
  }

  async file(
    // rawasi:feature organizations
    organizationId: string,
    // rawasi:end organizations
    id: string,
  ): Promise<AttachmentFile> {
    const row = await this.find(
      // rawasi:feature organizations
      organizationId,
      // rawasi:end organizations
      id,
    );
    const body = await this.storage.get(row.storageKey);
    if (!body) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'The file is gone from storage');
    return { name: row.fileName, mime: row.contentType, body };
  }

  onModuleInit(): void {
    this.trash.hooks('attachments', {
      purge: async (files) => {
        for (const key of files) await this.storage.delete(key);
      },
    });
  }

  async remove(
    // rawasi:feature organizations
    organizationId: string,
    // rawasi:end organizations
    id: string,
  ): Promise<void> {
    const row = await this.find(
      // rawasi:feature organizations
      organizationId,
      // rawasi:end organizations
      id,
    );
    // The file itself stays in the storage until the trash is emptied of it.
    await this.trash.remove(
      {
        type: 'attachments',
        model: 'Attachment',
        id,
        title: row.fileName,
        files: [row.storageKey],
        // rawasi:feature organizations
        organizationId,
        // rawasi:end organizations
      },
      (tx) => this.repo.delete(row.id, tx),
    );
    // rawasi:feature audit
    await this.audit.record({
      entityType: row.entityType,
      entityId: row.entityId,
      action: 'custom',
      description: `− ${row.fileName}`,
      metadata: { attachmentId: row.id },
      // rawasi:feature organizations
      scopeId: organizationId,
      // rawasi:end organizations
    });
    // rawasi:end audit
  }

  private async find(
    // rawasi:feature organizations
    organizationId: string,
    // rawasi:end organizations
    id: string,
  ): Promise<AttachmentRow> {
    const row = await this.repo.findById(
      // rawasi:feature organizations
      organizationId,
      // rawasi:end organizations
      id,
    );
    if (!row) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Attachment not found');
    return row;
  }
}
