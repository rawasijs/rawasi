import { once } from 'node:events';
import { open, type FileHandle } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { createDeflateRaw, createInflateRaw, crc32 } from 'node:zlib';
import { SheetFileError } from './errors';

// An .xlsx is a ZIP of XML files. Both directions work piece by piece: a workbook of a million rows
// never sits in memory, and a file made to swell when unpacked is stopped at a limit.

const LOCAL = 0x04034b50;
const CENTRAL = 0x02014b50;
const END = 0x06054b50;
const END64 = 0x06064b50;
const END64_LOCATOR = 0x07064b50;
const DESCRIPTOR = 0x08074b50;
const MAX32 = 0xffffffff;
/** A workbook has tens of entries; more is not one. */
const MAX_ENTRIES = 10_000;

const broken = (why: string) => new SheetFileError('SHEET_UNREADABLE', { why });

export interface ZipEntry {
  name: string;
  method: number;
  flags: number;
  compressedSize: number;
  /** Where the entry's local header starts. */
  offset: number;
}

async function bytesAt(file: FileHandle, position: number, length: number): Promise<Buffer> {
  const buffer = Buffer.alloc(length);
  const { bytesRead } = await file.read(buffer, 0, length, position);
  if (bytesRead < length) throw broken('cut short');
  return buffer;
}

/** A stretch of a file, piece by piece; `onRead` hears how many bytes have been read. */
export async function* pieces(
  file: FileHandle,
  start: number,
  length: number,
  onRead: (bytes: number) => void = () => undefined,
): AsyncGenerator<Buffer> {
  let read = 0;
  while (read < length) {
    const buffer = Buffer.allocUnsafe(Math.min(256 * 1024, length - read));
    const { bytesRead } = await file.read(buffer, 0, buffer.length, start + read);
    if (bytesRead === 0) throw broken('cut short');
    read += bytesRead;
    onRead(read);
    yield buffer.subarray(0, bytesRead);
  }
}

/** A ZIP on disk, read by its directory (at its end), each entry on its own. */
export class ZipFile {
  private constructor(
    private readonly file: FileHandle,
    readonly entries: ReadonlyMap<string, ZipEntry>,
  ) {}

  static async open(path: string): Promise<ZipFile> {
    const file = await open(path, 'r');
    try {
      return new ZipFile(file, await readDirectory(file));
    } catch (e) {
      await file.close();
      throw e;
    }
  }

  close(): Promise<void> {
    return this.file.close();
  }

  /**
   * An entry's bytes, unpacked as they are asked for. `maxBytes` stops an entry that unpacks to
   * more than it should. `onRead` hears how much of it has been read, from 0 to 1.
   */
  async *read(
    entry: ZipEntry,
    maxBytes: number,
    onRead: (done: number) => void = () => undefined,
  ): AsyncGenerator<Buffer> {
    if (entry.flags & 1) throw new SheetFileError('SHEET_LOCKED');
    if (entry.method !== 0 && entry.method !== 8) throw broken('compression');
    const header = await bytesAt(this.file, entry.offset, 30);
    if (header.readUInt32LE(0) !== LOCAL) throw broken('local header');
    const start = entry.offset + 30 + header.readUInt16LE(26) + header.readUInt16LE(28);
    if (entry.compressedSize === 0) return;
    let done = 0;
    const source = Readable.from(pieces(this.file, start, entry.compressedSize, (n) => (done = n)));
    const inflate = entry.method === 8 ? createInflateRaw() : undefined;
    const out = inflate ? source.pipe(inflate) : source;
    source.on('error', (e) => out.destroy(e));
    let size = 0;
    try {
      for await (const chunk of out as AsyncIterable<Buffer>) {
        size += chunk.length;
        if (size > maxBytes) throw new SheetFileError('SHEET_TOO_LARGE', { maxBytes });
        onRead(done / entry.compressedSize);
        yield chunk;
      }
    } catch (e) {
      if (e instanceof SheetFileError) throw e;
      throw broken(e instanceof Error ? e.message : 'unpacking');
    } finally {
      source.destroy();
      inflate?.destroy();
    }
  }
}

async function readDirectory(file: FileHandle): Promise<Map<string, ZipEntry>> {
  const { size } = await file.stat();
  const tailLength = Math.min(size, 22 + 0xffff);
  const tail = await bytesAt(file, size - tailLength, tailLength);
  let at = -1;
  for (let i = tail.length - 22; i >= 0 && at < 0; i--) if (tail.readUInt32LE(i) === END) at = i;
  if (at < 0) throw broken('no directory');
  let count = tail.readUInt16LE(at + 10);
  let length = tail.readUInt32LE(at + 12);
  let offset = tail.readUInt32LE(at + 16);
  if (at >= 20 && tail.readUInt32LE(at - 20) === END64_LOCATOR) {
    const end64 = await bytesAt(file, Number(tail.readBigUInt64LE(at - 20 + 8)), 56);
    if (end64.readUInt32LE(0) !== END64) throw broken('zip64 directory');
    count = Number(end64.readBigUInt64LE(32));
    length = Number(end64.readBigUInt64LE(40));
    offset = Number(end64.readBigUInt64LE(48));
  }
  if (count > MAX_ENTRIES || offset + length > size) throw broken('directory');
  const directory = await bytesAt(file, offset, length);
  const entries = new Map<string, ZipEntry>();
  let p = 0;
  for (let i = 0; i < count; i++) {
    if (p + 46 > length || directory.readUInt32LE(p) !== CENTRAL) throw broken('directory entry');
    const nameLength = directory.readUInt16LE(p + 28);
    const extraLength = directory.readUInt16LE(p + 30);
    const name = directory.toString('utf8', p + 46, p + 46 + nameLength).replace(/^\//, '');
    const entry: ZipEntry = {
      name,
      flags: directory.readUInt16LE(p + 8),
      method: directory.readUInt16LE(p + 10),
      compressedSize: directory.readUInt32LE(p + 20),
      offset: directory.readUInt32LE(p + 42),
    };
    // Sizes past 4 GB (or any, from some writers) are in the zip64 field, in this order.
    const unpacked = directory.readUInt32LE(p + 24);
    const extra = directory.subarray(p + 46 + nameLength, p + 46 + nameLength + extraLength);
    for (let x = 0; x + 4 <= extra.length; x += 4 + extra.readUInt16LE(x + 2)) {
      if (extra.readUInt16LE(x) !== 1) continue;
      let field = x + 4 + (unpacked === MAX32 ? 8 : 0);
      const next = () => {
        if (field + 8 > extra.length) throw broken('zip64 field');
        const value = Number(extra.readBigUInt64LE(field));
        field += 8;
        return value;
      };
      if (entry.compressedSize === MAX32) entry.compressedSize = next();
      if (entry.offset === MAX32) entry.offset = next();
    }
    entries.set(name, entry);
    p += 46 + nameLength + extraLength + directory.readUInt16LE(p + 32);
  }
  return entries;
}

export interface ZipPart {
  name: string;
  /** Its text, in pieces. */
  text: Iterable<string> | AsyncIterable<string>;
}

/** A ZIP written as its parts arrive: each piece is compressed and handed on before the next is asked for. */
export async function* zip(
  parts: Iterable<ZipPart> | AsyncIterable<ZipPart>,
): AsyncGenerator<Uint8Array> {
  const directory: Buffer[] = [];
  let offset = 0;
  for await (const part of parts) {
    const name = Buffer.from(part.name);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(LOCAL, 0);
    local.writeUInt16LE(20, 4);
    // Sizes follow the data (bit 3), names are UTF-8 (bit 11).
    local.writeUInt16LE(0x0808, 6);
    local.writeUInt16LE(8, 8);
    // 1980-01-01, the format's first day: the same rows make the same file.
    local.writeUInt16LE(0x21, 12);
    local.writeUInt16LE(name.length, 26);
    yield local;
    yield name;

    let crc = 0;
    let size = 0;
    let compressed = 0;
    const deflate = createDeflateRaw({ level: 4 });
    const ready: Buffer[] = [];
    let failed: Error | undefined;
    deflate.on('data', (c: Buffer) => ready.push(c));
    deflate.on('error', (e) => (failed = e));
    try {
      for await (const text of part.text) {
        const bytes = Buffer.from(text);
        if (!bytes.length) continue;
        crc = crc32(bytes, crc);
        size += bytes.length;
        await new Promise<void>((done, fail) =>
          deflate.write(bytes, (e) => (e ? fail(e) : done())),
        );
        while (ready.length) {
          compressed += ready[0]!.length;
          yield ready.shift()!;
        }
      }
      const ended = once(deflate, 'end');
      deflate.end();
      await ended;
      if (failed) throw failed;
    } finally {
      deflate.destroy();
    }
    for (const c of ready) {
      compressed += c.length;
      yield c;
    }
    if (size > MAX32 || offset > MAX32) throw new Error('A sheet past 4 GB: export fewer rows');
    const descriptor = Buffer.alloc(16);
    descriptor.writeUInt32LE(DESCRIPTOR, 0);
    descriptor.writeUInt32LE(crc, 4);
    descriptor.writeUInt32LE(compressed, 8);
    descriptor.writeUInt32LE(size, 12);
    yield descriptor;

    const central = Buffer.alloc(46);
    central.writeUInt32LE(CENTRAL, 0);
    central.writeUInt16LE(20, 4);
    local.copy(central, 6, 4, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed, 20);
    central.writeUInt32LE(size, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    directory.push(central, name);
    offset += local.length + name.length + compressed + descriptor.length;
  }
  const entries = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(END, 0);
  end.writeUInt16LE(directory.length / 2, 8);
  end.writeUInt16LE(directory.length / 2, 10);
  end.writeUInt32LE(entries.length, 12);
  end.writeUInt32LE(offset, 16);
  yield entries;
  yield end;
}
