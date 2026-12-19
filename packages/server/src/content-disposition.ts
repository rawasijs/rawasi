/**
 * `Content-Disposition` for a download, with an ASCII fallback and the UTF-8 name (RFC 6266), so
 * an Arabic file name survives («فاتورة.pdf») and a name cannot break the header. Writing
 * `attachment; filename="${name}"` by hand makes Node throw ERR_INVALID_CHAR on the first Arabic
 * letter, and lets a quote or a line break in the name into the header.
 */
export function contentDisposition(
  fileName: string,
  type: 'attachment' | 'inline' = 'attachment',
): string {
  const cleaned = fileName.replace(/[\r\n"\\/]/g, '_').trim() || 'file';
  const ascii = cleaned.replace(/[^\x20-\x7e]/g, '_');
  return `${type}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(cleaned)}`;
}
