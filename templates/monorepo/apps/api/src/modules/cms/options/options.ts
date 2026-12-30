import type { Prisma } from '../../../generated/prisma';
import { recordOf } from '../common/content';
import { OPTION_PAGES, type OptionPageKey } from '../common/site-pages';
import type { LocalizedTextDto } from '../settings/dto/settings.dto';
import type { CmsOptionsDto } from './dto/options.dto';

/** The site before the staff changed anything of it. */
export const DEFAULT_OPTIONS: CmsOptionsDto = {
  pages: OPTION_PAGES.map((key) => ({ key, enabled: true, title: null, intro: null })),
  buttons: { whatsapp: { enabled: true, label: null, message: null } },
  closed: { enabled: false, title: null, text: null },
  contact: { formId: null },
};

const flag = (v: unknown, usual: boolean) => (typeof v === 'boolean' ? v : usual);
const words = (v: unknown): LocalizedTextDto | null => {
  const { ar, en } = recordOf(v);
  return typeof ar === 'string' && ar ? { ar, en: typeof en === 'string' && en ? en : null } : null;
};

/**
 * The options as stored, whole: what was never saved (a page the site got since) is at its usual,
 * and what the site no longer has is left out. So a new option needs no migration.
 */
export function readOptions(stored: Prisma.JsonValue | null | undefined): CmsOptionsDto {
  const s = recordOf(stored);
  const usual = DEFAULT_OPTIONS;
  const saved = new Map(
    (Array.isArray(s.pages) ? s.pages : []).map((p) => [recordOf(p).key, recordOf(p)]),
  );
  const whatsapp = recordOf(recordOf(s.buttons).whatsapp);
  const closed = recordOf(s.closed);
  const { formId } = recordOf(s.contact);
  return {
    pages: usual.pages.map((page) => {
      const own = saved.get(page.key) ?? {};
      return {
        key: page.key,
        enabled: flag(own.enabled, page.enabled),
        title: words(own.title),
        intro: words(own.intro),
      };
    }),
    buttons: {
      whatsapp: {
        enabled: flag(whatsapp.enabled, usual.buttons.whatsapp.enabled),
        label: words(whatsapp.label),
        message: words(whatsapp.message),
      },
    },
    closed: {
      enabled: flag(closed.enabled, usual.closed.enabled),
      title: words(closed.title),
      text: words(closed.text),
    },
    contact: { formId: typeof formId === 'string' ? formId : null },
  };
}

/** Whether one of the site's own pages is open: until the staff close it. */
export const pageIsOpen = (options: CmsOptionsDto, key: OptionPageKey): boolean =>
  options.pages.find((p) => p.key === key)?.enabled ?? true;
