import { MemoryStorageDriver } from '@rawasi/storage';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { trashStub, TX } from '../../trash/tests/trash.stub';
import type { Env } from '../../../config/env';
// rawasi:feature audit
import type { IAuditTrail } from '../../audit/interfaces/audit-trail.interface';
// rawasi:end audit
import { AttachmentsService, cleanFileName, MAX_ATTACHMENTS } from '../attachments.service';
import type {
  AttachmentRow,
  IAttachmentsRepository,
} from '../interfaces/attachments.repository.interface';

// rawasi:feature organizations
const ORG = 'org-1';
// rawasi:end organizations
const PDF = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n');
const target = { entityType: 'roles', entityId: 'r1' };
const row = (over: Partial<AttachmentRow> = {}): AttachmentRow => ({
  id: 'a1',
  entityType: 'roles',
  entityId: 'r1',
  fileName: 'contract.pdf',
  contentType: 'application/pdf',
  size: PDF.byteLength,
  storageKey: 'attachments/2026/12/x.pdf',
  uploadedBy: { id: 'u1', name: 'سارة' },
  createdAt: new Date(0),
  ...over,
});

describe('AttachmentsService', () => {
  let repo: { [K in keyof IAttachmentsRepository]: ReturnType<typeof vi.fn> };
  let storage: MemoryStorageDriver;
  let service: AttachmentsService;
  let trash: ReturnType<typeof trashStub>;
  // rawasi:feature audit
  let audit: { record: ReturnType<typeof vi.fn> };
  // rawasi:end audit

  beforeEach(() => {
    repo = {
      list: vi.fn().mockResolvedValue([row()]),
      findById: vi.fn().mockResolvedValue(row()),
      count: vi.fn().mockResolvedValue(0),
      create: vi.fn((data: Partial<AttachmentRow>) => Promise.resolve(row(data))),
      delete: vi.fn(),
    };
    storage = new MemoryStorageDriver();
    // rawasi:feature audit
    audit = { record: vi.fn() };
    // rawasi:end audit
    trash = trashStub();
    service = new AttachmentsService(
      repo as unknown as IAttachmentsRepository,
      storage,
      { MEDIA_MAX_MB: 1 } as Env,
      () => new Date('2026-12-18T09:00:00Z'),
      // rawasi:feature audit
      audit as unknown as IAuditTrail,
      // rawasi:end audit
      trash,
    );
  });

  const upload = (buffer: Buffer, name = 'contract.pdf') =>
    service.upload(
      // rawasi:feature organizations
      ORG,
      // rawasi:end organizations
      'u1',
      target,
      { buffer, originalname: name, size: buffer.byteLength },
    );

  it('keeps a PDF: its type from its bytes, its name cleaned, the key never the client’s', async () => {
    const made = await upload(PDF, '../../etc/عقد الإيجار.pdf');
    const data = repo.create.mock.calls[0]![0] as AttachmentRow;
    expect(data).toMatchObject({
      entityType: 'roles',
      entityId: 'r1',
      fileName: 'عقد الإيجار.pdf',
      contentType: 'application/pdf',
      uploadedById: 'u1',
    });
    expect(data.storageKey).toMatch(/^attachments\/2026\/12\/[0-9a-f-]+\.pdf$/);
    expect(await storage.get(data.storageKey)).not.toBeNull();
    expect(made).not.toHaveProperty('storageKey');
  });

  it('refuses what is not a PDF or an image, too large, an unknown resource, too many', async () => {
    await expect(upload(Buffer.from('<html><script>'), 'x.pdf')).rejects.toMatchObject({
      status: 400,
    });
    await expect(upload(Buffer.concat([PDF, Buffer.alloc(1024 * 1024)]))).rejects.toMatchObject({
      status: 413,
    });
    await expect(
      service.upload(
        // rawasi:feature organizations
        ORG,
        // rawasi:end organizations
        'u1',
        { entityType: 'nothing', entityId: 'x' },
        { buffer: PDF, originalname: 'a.pdf', size: PDF.byteLength },
      ),
    ).rejects.toMatchObject({ status: 400 });
    repo.count.mockResolvedValue(MAX_ATTACHMENTS);
    await expect(upload(PDF)).rejects.toMatchObject({ status: 409 });
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('leaves no file in storage when its row cannot be written', async () => {
    repo.create.mockRejectedValue(new Error('db down'));
    const put = vi.spyOn(storage, 'put');
    await expect(upload(PDF)).rejects.toThrow('db down');
    const key = put.mock.calls[0]![0];
    expect(await storage.get(key)).toBeNull();
  });

  it('serves the file, and deletes the row and the bytes', async () => {
    await storage.put(row().storageKey, new Uint8Array(PDF), { contentType: 'application/pdf' });
    const file = await service.file(
      // rawasi:feature organizations
      ORG,
      // rawasi:end organizations
      'a1',
    );
    expect(file).toMatchObject({ name: 'contract.pdf', mime: 'application/pdf' });
    await service.remove(
      // rawasi:feature organizations
      ORG,
      // rawasi:end organizations
      'a1',
    );
    expect(repo.delete).toHaveBeenCalledWith('a1', TX);
    // Its file waits in the storage, until it is gone from the trash too.
    expect(trash.kept).toMatchObject([{ id: 'a1', files: [row().storageKey] }]);
    expect(await storage.get(row().storageKey)).not.toBeNull();
    service.onModuleInit();
    await trash.hooks.mock.calls[0]![1].purge!([row().storageKey]);
    expect(await storage.get(row().storageKey)).toBeNull();
    repo.findById.mockResolvedValue(null);
    await expect(
      service.file(
        // rawasi:feature organizations
        ORG,
        // rawasi:end organizations
        'nope',
      ),
    ).rejects.toMatchObject({ status: 404 });
  });

  // rawasi:feature audit
  it('records each file added or removed on its record, in the activity log', async () => {
    await upload(PDF);
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        entityType: 'roles',
        entityId: 'r1',
        description: '+ contract.pdf',
      }),
    );
  });

  // rawasi:end audit
  it('cleans a file name', () => {
    expect(cleanFileName('C:\\Users\\me\\scan.png')).toBe('scan.png');
    expect(cleanFileName('a\u0000b.pdf')).toBe('ab.pdf');
    expect(cleanFileName('   ')).toBe('file');
    expect(cleanFileName(`${'x'.repeat(300)}.pdf`)).toHaveLength(200);
    expect(cleanFileName(`😀${'x'.repeat(195)}.pdf`)).toBe(`😀${'x'.repeat(195)}.pdf`);
  });
});
