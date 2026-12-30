import { telHref } from '@rawasi/cms';
import type { Site } from '@starter/api-types';
import { useStrings } from '../lib/i18n';
import { Icon } from './Icon';

/**
 * The offices, each opening on Google Maps when pressed (a phone opens its Maps app by itself),
 * with its own number under it. Nothing when there are none.
 */
export function Offices({
  offices,
  className = '',
}: {
  offices: Site['offices'];
  className?: string;
}) {
  const words = useStrings();
  if (offices.length === 0) return null;
  return (
    <ul aria-label={words.contact.offices} className={className}>
      {offices.map((office, i) => (
        <li key={i}>
          <a
            href={office.mapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex min-h-11 items-start gap-2 py-2 text-ink-2 hover:text-brand"
          >
            <Icon name="pin" size={18} className="mt-1" />
            <span className="flex min-w-0 flex-col">
              <span className="flex flex-wrap items-baseline gap-x-2.5">
                <span className="font-semibold wrap-anywhere">{office.name}</span>{' '}
                <span className="text-sm text-brand underline underline-offset-4 group-hover:no-underline">
                  {words.footer.openMap}
                </span>
              </span>
              {office.address && (
                <span className="text-sm text-muted wrap-anywhere">{office.address}</span>
              )}
            </span>
          </a>
          {office.phone && (
            <a
              href={telHref(office.phone)}
              className="ms-[26px] inline-flex min-h-11 items-center text-ink-2 underline-offset-4 hover:text-brand hover:underline"
            >
              <span className="sr-only">{`${words.contact.phone}, ${office.name}: `}</span>
              <span dir="ltr">{office.phone}</span>
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}
