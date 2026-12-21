import type { MediaRef } from '@starter/api-types';
import { Icon } from '@/components/Icon';
import { isFilm } from './kinds';

type File = Pick<MediaRef, 'url' | 'mime' | 'poster'>;

/** A file of the library as a picture filling its box: a film's still with a sign it plays. */
export function Thumb({ media, fit = 'object-cover' }: { media: File; fit?: string }) {
  const film = isFilm(media);
  const src = film ? media.poster : media.mime.startsWith('image/') ? media.url : null;
  return (
    <span className="relative flex size-full items-center justify-center">
      {src ? (
        <img src={src} alt="" loading="lazy" className={`size-full ${fit}`} />
      ) : (
        <Icon name={film ? 'film' : 'page'} size={36} className="text-faint" />
      )}
      {film && src && (
        <span className="absolute flex size-10 items-center justify-center rounded-full bg-black/60 text-white">
          <Icon name="play" size={18} />
        </span>
      )}
    </span>
  );
}
