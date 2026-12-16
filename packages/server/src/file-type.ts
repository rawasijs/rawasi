/**
 * The type of an upload read from its first bytes, never from the client's MIME or file name.
 * SVG and HTML are never accepted as images: they can carry script.
 */
export interface FileType {
  mime: string;
  ext: string;
}

const startsWith = (buf: Uint8Array, bytes: number[], offset = 0) =>
  bytes.every((b, i) => buf[offset + i] === b);
const ascii = (buf: Uint8Array, text: string, offset = 0) =>
  startsWith(
    buf,
    [...text].map((c) => c.charCodeAt(0)),
    offset,
  );

const OFFICE: Record<string, FileType> = {
  docx: {
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ext: 'docx',
  },
  xlsx: { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', ext: 'xlsx' },
  pptx: {
    mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    ext: 'pptx',
  },
};

function zipKind(buf: Uint8Array): FileType {
  // Office files are zips whose entries live under word/, xl/ or ppt/.
  const text = Buffer.from(buf.subarray(0, Math.min(buf.length, 64 * 1024))).toString('latin1');
  if (text.includes('word/')) return OFFICE.docx!;
  if (text.includes('xl/')) return OFFICE.xlsx!;
  if (text.includes('ppt/')) return OFFICE.pptx!;
  return { mime: 'application/zip', ext: 'zip' };
}

export function sniffFileType(buf: Uint8Array): FileType | null {
  if (startsWith(buf, [0xff, 0xd8, 0xff])) return { mime: 'image/jpeg', ext: 'jpg' };
  if (startsWith(buf, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { mime: 'image/png', ext: 'png' };
  }
  if (ascii(buf, 'GIF87a') || ascii(buf, 'GIF89a')) return { mime: 'image/gif', ext: 'gif' };
  if (ascii(buf, 'RIFF') && ascii(buf, 'WEBP', 8)) return { mime: 'image/webp', ext: 'webp' };
  if (ascii(buf, '%PDF-')) return { mime: 'application/pdf', ext: 'pdf' };
  if (ascii(buf, 'ftyp', 4)) {
    const brand = Buffer.from(buf.subarray(8, 12)).toString('latin1');
    if (/^(heic|heix|mif1|msf1)$/.test(brand)) return { mime: 'image/heic', ext: 'heic' };
    if (brand === 'avif') return { mime: 'image/avif', ext: 'avif' };
    if (brand.startsWith('qt')) return { mime: 'video/quicktime', ext: 'mov' };
    return { mime: 'video/mp4', ext: 'mp4' };
  }
  if (startsWith(buf, [0x50, 0x4b, 0x03, 0x04])) return zipKind(buf);
  if (startsWith(buf, [0x1a, 0x45, 0xdf, 0xa3])) return { mime: 'video/webm', ext: 'webm' };
  if (ascii(buf, 'ID3') || startsWith(buf, [0xff, 0xfb])) return { mime: 'audio/mpeg', ext: 'mp3' };
  return null;
}

/** Plain text (CSV, TXT): valid UTF-8 with no NUL byte and no markup at the start. */
export function looksLikeText(buf: Uint8Array): boolean {
  const sample = buf.subarray(0, Math.min(buf.length, 8192));
  if (sample.includes(0)) return false;
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(sample);
  } catch {
    return false;
  }
  return !/^\s*</.test(text);
}

/** The sniffed type if it is one of `allowed` (MIME types; `text/csv`/`text/plain` use looksLikeText). */
export function detectAllowedType(buf: Uint8Array, allowed: readonly string[]): FileType | null {
  const sniffed = sniffFileType(buf);
  if (sniffed) return allowed.includes(sniffed.mime) ? sniffed : null;
  if (looksLikeText(buf)) {
    if (allowed.includes('text/csv')) return { mime: 'text/csv', ext: 'csv' };
    if (allowed.includes('text/plain')) return { mime: 'text/plain', ext: 'txt' };
  }
  return null;
}

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const;
export const DOCUMENT_TYPES = ['application/pdf', ...IMAGE_TYPES] as const;

/** An image's size in pixels, as a browser draws it. */
export interface ImageSize {
  width: number;
  height: number;
}

const u16be = (b: Uint8Array, i: number) => ((b[i] ?? 0) << 8) | (b[i + 1] ?? 0);
const u16le = (b: Uint8Array, i: number) => (b[i] ?? 0) | ((b[i + 1] ?? 0) << 8);
const u24le = (b: Uint8Array, i: number) => u16le(b, i) | ((b[i + 2] ?? 0) << 16);
const u32be = (b: Uint8Array, i: number) => u16be(b, i) * 0x10000 + u16be(b, i + 2);

/** A JPEG's EXIF orientation (1–8) from its APP1 segment, or 1. */
function exifOrientation(buf: Uint8Array, start: number, end: number): number {
  if (!ascii(buf, 'Exif\0\0', start)) return 1;
  const tiff = start + 6;
  const little = ascii(buf, 'II', tiff);
  if (!little && !ascii(buf, 'MM', tiff)) return 1;
  const u16 = (i: number) => (little ? u16le(buf, i) : u16be(buf, i));
  const u32 = (i: number) => (little ? u16le(buf, i) + u16le(buf, i + 2) * 0x10000 : u32be(buf, i));
  const ifd = tiff + u32(tiff + 4);
  if (ifd + 2 > end) return 1;
  const count = u16(ifd);
  for (let n = 0; n < count; n++) {
    const entry = ifd + 2 + n * 12;
    if (entry + 12 > end) break;
    if (u16(entry) === 0x0112) {
      const value = u16(entry + 8);
      return value >= 1 && value <= 8 ? value : 1;
    }
  }
  return 1;
}

function jpegSize(buf: Uint8Array): ImageSize | null {
  let i = 2;
  let orientation = 1;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) return null;
    const marker = buf[i + 1]!;
    if (marker === 0xff) {
      i++;
      continue;
    }
    const length = u16be(buf, i + 2);
    if (length < 2) return null;
    if (marker === 0xe1)
      orientation = exifOrientation(buf, i + 4, Math.min(buf.length, i + 2 + length));
    // Start of frame (baseline, progressive, …): height then width.
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      const height = u16be(buf, i + 5);
      const width = u16be(buf, i + 7);
      if (!width || !height) return null;
      // Orientations 5–8 turn the picture a quarter: the browser shows it the other way round.
      return orientation >= 5 ? { width: height, height: width } : { width, height };
    }
    i += 2 + length;
  }
  return null;
}

function webpSize(buf: Uint8Array): ImageSize | null {
  if (ascii(buf, 'VP8 ', 12) && buf.length >= 30)
    return { width: u16le(buf, 26) & 0x3fff, height: u16le(buf, 28) & 0x3fff };
  if (ascii(buf, 'VP8L', 12) && buf.length >= 25) {
    const bits =
      (buf[21] ?? 0) | ((buf[22] ?? 0) << 8) | ((buf[23] ?? 0) << 16) | ((buf[24] ?? 0) << 24);
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
  }
  if (ascii(buf, 'VP8X', 12) && buf.length >= 30)
    return { width: u24le(buf, 24) + 1, height: u24le(buf, 27) + 1 };
  return null;
}

/**
 * Width and height from an image's own header (JPEG with its EXIF turn, PNG, GIF, WebP), without
 * decoding it: the size a page reserves before the image arrives. Null for anything else.
 */
export function imageSize(buf: Uint8Array): ImageSize | null {
  const type = sniffFileType(buf)?.mime;
  let size: ImageSize | null = null;
  if (type === 'image/png' && ascii(buf, 'IHDR', 12) && buf.length >= 24)
    size = { width: u32be(buf, 16), height: u32be(buf, 20) };
  else if (type === 'image/gif' && buf.length >= 10)
    size = { width: u16le(buf, 6), height: u16le(buf, 8) };
  else if (type === 'image/webp') size = webpSize(buf);
  else if (type === 'image/jpeg') size = jpegSize(buf);
  return size && size.width > 0 && size.height > 0 ? size : null;
}
