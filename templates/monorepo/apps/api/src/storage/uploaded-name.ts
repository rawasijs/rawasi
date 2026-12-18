/**
 * A multipart file name as the browser sent it: UTF-8 bytes the parser read as Latin-1
 * («ØµÙˆØ±Ø©.jpg» → «صورة.jpg»). A name that is not such a mix-up is kept as it is.
 */
export function uploadedName(raw: string): string {
  if (!/[\u0080-ÿ]/.test(raw)) return raw;
  const bytes = Buffer.from(raw, 'latin1');
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return raw;
  }
}
