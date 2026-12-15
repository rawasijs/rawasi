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
