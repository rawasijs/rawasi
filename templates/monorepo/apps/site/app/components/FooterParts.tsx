import type { MediaRef, Site } from '@starter/api-types';
import type { ReactNode } from 'react';
import { useStrings } from '../lib/i18n';
import { ContentLink } from './ContentLink';
import { Icon } from './Icon';

type Item = Site['look']['footer']['rows'][number]['cells'][number]['items'][number];

/** How tall a picture, or a licence's mark, stands. */
const HEIGHTS = { small: 'h-9', medium: 'h-14', large: 'h-20' } as const;

/** What leads somewhere when it was given an address, and only shows otherwise. */
function Leads({
  href,
  className,
  children,
}: {
  href: string | null;
  className: string;
  children: ReactNode;
}) {
  if (!href) return <span className={className}>{children}</span>;
  return (
    <ContentLink
      href={href}
      className={`${className} rounded-control transition-opacity hover:opacity-80`}
    >
      {children}
    </ContentLink>
  );
}

function Picture({ media, alt, size }: { media: MediaRef; alt: string; size: Item['size'] }) {
  return (
    <img
      src={media.url}
      alt={alt}
      width={media.width ?? undefined}
      height={media.height ?? undefined}
      loading="lazy"
      decoding="async"
      className={`${HEIGHTS[size]} w-auto max-w-full object-contain`}
    />
  );
}

/** Pictures side by side (partners, ways to pay, an association's mark), each a link when it has one. */
export function FooterPictures({ images, size }: Pick<Item, 'images' | 'size'>) {
  return (
    <ul className="flex flex-wrap items-center gap-x-5 gap-y-3">
      {images.map((x, i) => (
        <li key={i} className="max-w-full">
          <Leads href={x.href} className="flex min-h-11 items-center">
            <Picture media={x.media} alt={x.alt} size={size} />
          </Leads>
        </li>
      ))}
    </ul>
  );
}

/** The licences the company works by: each its mark, whose it is and its number, leading to its proof. */
export function FooterLicences({ licences, size }: Pick<Item, 'licences' | 'size'>) {
  const words = useStrings();
  return (
    <ul className="flex flex-col gap-4">
      {licences.map((l, i) => (
        <li key={i}>
          <Leads href={l.href} className="flex min-h-11 items-center gap-3">
            {/* Its name is written beside it. */}
            {l.media && (
              <span className="flex shrink-0 rounded-control bg-white p-1.5">
                <Picture media={l.media} alt="" size={size} />
              </span>
            )}
            <span className="flex min-w-0 flex-col">
              <span className="font-semibold text-ink wrap-anywhere">{l.name}</span>
              {l.number && (
                <span className="text-sm text-muted">
                  {words.footer.licenceNumber}{' '}
                  <bdi dir="ltr" className="num wrap-anywhere">
                    {l.number}
                  </bdi>
                </span>
              )}
            </span>
          </Leads>
        </li>
      ))}
    </ul>
  );
}

/** A place on Google Maps: the map itself when it is shown, the address, and a link that opens it. */
export function FooterMap({ map, title }: { map: NonNullable<Item['map']>; title: string }) {
  const words = useStrings();
  return (
    <div className="flex flex-col gap-2">
      {map.embed && (
        <iframe
          src={map.embed}
          title={title}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
          className="h-52 w-full rounded-card border border-line"
        />
      )}
      <a
        href={map.url}
        target="_blank"
        rel="noopener noreferrer"
        className="group flex min-h-11 items-start gap-2 py-2 text-ink-2 hover:text-brand"
      >
        <Icon name="pin" size={18} className="mt-1" />
        <span className="flex min-w-0 flex-col">
          {map.address && <span className="whitespace-pre-line wrap-anywhere">{map.address}</span>}
          <span className="text-sm text-brand underline underline-offset-4 group-hover:no-underline">
            {words.footer.openMap}
          </span>
        </span>
      </a>
    </div>
  );
}
