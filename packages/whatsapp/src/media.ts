import { WhatsAppClient, WhatsAppError, type WhatsAppConfig } from './client';

/** Hosts Meta serves media from; the download link must be one of them. */
export const MEDIA_HOST_SUFFIXES = [
  '.facebook.com',
  '.fbcdn.net',
  '.fbsbx.com',
  '.whatsapp.net',
] as const;
export const MAX_MEDIA_BYTES = 20 * 1024 * 1024;

export interface DownloadedMedia {
  bytes: Uint8Array;
  mimeType: string;
  sha256?: string;
}

/**
 * Downloads an inbound attachment: looks its link up by id, checks the link is Meta's, then
 * fetches it with the token, refusing anything over `maxBytes`. Store it with
 * `@rawasi/storage`'s `storeUpload` so its type is checked by content.
 */
export async function downloadMedia(
  config: WhatsAppConfig,
  mediaId: string,
  options: { maxBytes?: number } = {},
): Promise<DownloadedMedia> {
  const info = await new WhatsAppClient(config).request(`/${encodeURIComponent(mediaId)}`, {
    method: 'GET',
  });
  const url = typeof info.url === 'string' ? info.url : '';
  let host = '';
  try {
    const u = new URL(url);
    host = u.protocol === 'https:' ? u.hostname : '';
  } catch {
    host = '';
  }
  if (!host || !MEDIA_HOST_SUFFIXES.some((s) => host.endsWith(s))) {
    throw new WhatsAppError(null, null, 'media link is not on a Meta host', false);
  }
  const max = options.maxBytes ?? MAX_MEDIA_BYTES;
  if (typeof info.file_size === 'number' && info.file_size > max)
    throw new WhatsAppError(null, null, 'media too large', false);
  const res = await (config.fetch ?? fetch)(url, {
    headers: { authorization: `Bearer ${config.accessToken}` },
    redirect: 'manual',
  });
  if (!res.ok)
    throw new WhatsAppError(res.status, null, `media HTTP ${res.status}`, res.status >= 500);
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.byteLength > max) throw new WhatsAppError(null, null, 'media too large', false);
  return {
    bytes,
    mimeType:
      typeof info.mime_type === 'string'
        ? info.mime_type
        : (res.headers.get('content-type') ?? 'application/octet-stream'),
    ...(typeof info.sha256 === 'string' ? { sha256: info.sha256 } : {}),
  };
}
