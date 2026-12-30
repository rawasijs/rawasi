import type { CmsMedia } from '@starter/api-types';
import { api } from '@/api/client';

/** What the library takes, as a file input says it. */
export const ACCEPT = {
  image: 'image/jpeg,image/png,image/webp,image/gif,image/svg+xml',
  film: 'video/mp4,video/webm',
  any: 'image/jpeg,image/png,image/webp,image/gif,image/svg+xml,video/mp4,video/webm',
  all: 'image/jpeg,image/png,image/webp,image/gif,image/svg+xml,video/mp4,video/webm,application/pdf',
} as const;

const isFilm = (file: File) => file.type.startsWith('video/');
/** Wide enough for a computer's screen, small enough to come before the film. */
const STILL_WIDTH = 1600;

/** A film's first moment as a picture, drawn by the browser; null when it cannot play the film. */
export function stillOf(file: File): Promise<Blob | null> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    const url = URL.createObjectURL(file);
    const done = (still: Blob | null) => {
      clearTimeout(timer);
      URL.revokeObjectURL(url);
      resolve(still);
    };
    const timer = setTimeout(() => done(null), 15_000);
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.onerror = () => done(null);
    // A moment in: many films open on black.
    video.onloadeddata = () => (video.currentTime = Math.min(0.2, video.duration / 2 || 0));
    video.onseeked = () => {
      const scale = Math.min(1, STILL_WIDTH / video.videoWidth);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      const pen = canvas.getContext('2d');
      if (!pen || !canvas.width) return done(null);
      pen.drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(done, 'image/jpeg', 0.82);
    };
    video.src = url;
  });
}

/**
 * A file into the library. A film goes with its first moment as a picture: what visitors see while
 * it loads, where films do not play by themselves, and in the library.
 */
export async function uploadFile(
  file: File,
  still: (film: File) => Promise<Blob | null> = stillOf,
): Promise<CmsMedia> {
  const name = file.name;
  if (!isFilm(file)) return api.cms.media.upload(file, { name });
  const picture = await still(file);
  const poster =
    picture &&
    (await api.cms.media.upload(picture, { name: `${name.replace(/\.[^.]+$/, '')}.jpg` }));
  return api.cms.media.upload(file, { name, ...(poster ? { posterId: poster.id } : {}) });
}
