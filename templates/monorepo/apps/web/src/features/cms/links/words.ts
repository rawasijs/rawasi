import { readLink, type LinkParts } from '@rawasi/cms';
import { useTranslation } from 'react-i18next';
import type { LinkKind, LinkState, LinkTarget } from '@starter/api-types';
import type { Tone } from '@starter/shared';
import { quoted } from '@starter/shared';
import type { IconName } from '@/components/Icon';
import { useLinksHere } from './context';

/** The ways a link may lead, in the order they are offered. */
export const WAYS = ['site', 'place', 'whatsapp', 'phone', 'email', 'web'] as const;
export type Way = LinkParts['kind'];

export const WAY_ICONS: Record<Way, IconName> = {
  site: 'page',
  place: 'steps',
  whatsapp: 'whatsapp',
  phone: 'phone',
  email: 'mail',
  web: 'external',
};

export const KIND_ICONS: Record<LinkKind, IconName> = {
  own: 'globe',
  contact: 'phone',
  page: 'page',
  post: 'post',
  category: 'tag',
  site: 'globe',
};

/** How loudly it is said that a link opens nothing: waiting for its day is not a mistake. */
export const stateTone = (state: LinkState): Tone =>
  state === 'missing' || state === 'archived' ? 'danger' : 'amber';

export interface LinkWords {
  icon: IconName;
  /** What it opens, by its name: «من نحن», never only its address. */
  title: string;
  /** Under it: its address, the number, the message. Written from left to right when `ltr`. */
  note?: string;
  ltr?: boolean;
  /** Why visitors do not reach it, when they do not. */
  problem?: { text: string; tone: Tone };
}

/** An address as people read it: Arabic in letters, not `%D9%85`. */
export const legible = (href: string) => {
  try {
    return decodeURI(href);
  } catch {
    return href;
  }
};

const hostOf = (url: string) => {
  try {
    const { hostname, pathname, search } = new URL(url);
    return {
      host: hostname.replace(/^www\./, ''),
      rest: legible(`${pathname}${search}`.slice(1)),
    };
  } catch {
    return { host: url, rest: '' };
  }
};

/** What a link is, in words. */
export function useLinkWords() {
  const { t } = useTranslation();
  const { places } = useLinksHere();
  const problemOf = (state: LinkState, kind: LinkKind) =>
    state === 'open'
      ? undefined
      : {
          text: kind === 'contact' ? t('cms.links.notSet') : t(`cms.links.states.${state}`),
          tone: stateTone(state),
        };
  return {
    problemOf,
    of(href: string, target: LinkTarget | null | undefined): LinkWords {
      const parts = readLink(href);
      const problem = target ? problemOf(target.state, target.kind) : undefined;
      if (!parts)
        return {
          icon: 'alert',
          title: href,
          problem: { text: t('cms.links.invalid'), tone: 'danger' },
        };
      const own = (value: string) =>
        value ? { note: value, ltr: true } : { note: t('cms.links.own'), problem };
      switch (parts.kind) {
        case 'site':
          return {
            icon: target ? KIND_ICONS[target.kind] : 'page',
            title: target?.title ?? legible(href),
            note: target?.title ? legible(href) : undefined,
            ltr: true,
            problem,
          };
        case 'place': {
          const place = places?.find((p) => p.anchor === parts.anchor);
          return {
            icon: WAY_ICONS.place,
            title: place ? place.gist || place.name : `#${parts.anchor}`,
            note: t('cms.links.inPage'),
            problem:
              places && !place && parts.anchor
                ? { text: t('cms.links.states.missing'), tone: 'danger' }
                : undefined,
          };
        }
        case 'whatsapp':
          return {
            icon: WAY_ICONS.whatsapp,
            title: t('cms.links.ways.whatsapp'),
            ...own(parts.number),
            ...(parts.text && { note: quoted(parts.text), ltr: false }),
          };
        case 'phone':
          return {
            icon: WAY_ICONS.phone,
            title: t('cms.links.ways.phone'),
            ...own(parts.number),
          };
        case 'email':
          return {
            icon: WAY_ICONS.email,
            title: t('cms.links.ways.email'),
            ...own(parts.address),
          };
        case 'web': {
          const { host, rest } = hostOf(parts.url);
          return { icon: WAY_ICONS.web, title: host, note: rest || undefined, ltr: true };
        }
      }
    },
  };
}
