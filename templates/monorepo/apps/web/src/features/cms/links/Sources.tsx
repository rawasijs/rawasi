import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { CmsMediaUse, CmsUse, LinkSource } from '@starter/api-types';
import { Icon, type IconName } from '@/components/Icon';
import { useSources } from './useSources';

/** Somewhere on the site: a link stands there, a file or a form is shown. */
type Source = LinkSource | CmsMediaUse | CmsUse;

const ICONS: Record<Source['kind'], IconName> = {
  home: 'home',
  menu: 'menu',
  look: 'palette',
  consent: 'chart',
  film: 'film',
  redirect: 'swap',
  page: 'page',
  post: 'post',
  contact: 'mail',
  shared: 'copy',
};

/** The part of the identity it is in: a button of the header or the footer, or a logo. */
const lookPart = (s: Source) => ('place' in s ? (s.place ?? 'header') : 'logos');

/** Where in the admin the link, or the file shown, is changed. */
function placeOf(s: Source): string {
  switch (s.kind) {
    case 'home':
      return '/cms/settings';
    case 'menu':
      return `/cms/menus?menu=${s.place}&locale=${s.locale}`;
    case 'look':
      return `/cms/look?tab=${lookPart(s)}`;
    case 'consent':
      return '/cms/tracking';
    case 'film':
      return `/cms/media/${s.id}`;
    case 'redirect':
      return `/cms/redirects/${s.id}`;
    case 'page':
      return `/cms/pages/${s.id}`;
    case 'post':
      return `/cms/posts/${s.id}`;
    case 'shared':
      return `/cms/shared-sections/${s.id}`;
    case 'contact':
      return '/cms/options';
  }
}

/** Each place a link is in, or a file is shown: its name, what it is, and the way to change it there. */
export function SourcesList({
  sources,
  total,
}: {
  sources: readonly Source[];
  /** How many there are, where only the first are here. */
  total: number;
}) {
  const { t } = useTranslation();
  const where = (s: Source) =>
    s.kind === 'menu'
      ? t(`cms.links.from.menu.${s.place ?? 'header'}`)
      : s.kind === 'look'
        ? t(`cms.links.from.look.${lookPart(s)}`)
        : t(`cms.links.from.${s.kind}`);
  return (
    <ul className="flex flex-col gap-0.5">
      {sources.map((s, i) => (
        <li key={i}>
          <Link
            to={placeOf(s)}
            className="flex min-h-10 items-center gap-2.5 rounded-lg px-2 text-ink no-underline hover:bg-sunken"
          >
            <Icon name={ICONS[s.kind]} size={17} className="shrink-0 text-muted" />
            <bdi className="min-w-0 truncate text-[13.5px] font-medium">{s.title ?? where(s)}</bdi>
            {s.title && (
              <span className="ms-auto shrink-0 text-[12.5px] text-faint">
                {where(s)}
                {s.locale === 'en' && ` · ${t('cms.locales.en')}`}
              </span>
            )}
          </Link>
        </li>
      ))}
      {total > sources.length && (
        <li className="px-2 py-1 text-[12.5px] text-faint">
          {t('cms.links.more', { count: total - sources.length })}
        </li>
      )}
    </ul>
  );
}

/** The same places under a warning, before something goes. */
export function SourcesNote({
  title,
  ...places
}: { title: string } & Parameters<typeof SourcesList>[0]) {
  return (
    <section className="flex flex-col gap-1.5 rounded-xl border border-line bg-ground p-3">
      <h3 className="flex items-start gap-2 text-[13.5px] font-semibold">
        <Icon name="alert" size={17} className="mt-0.5 shrink-0 text-amber" />
        {title}
      </h3>
      <SourcesList {...places} />
    </section>
  );
}

/** Before a page is taken off the site: the links that would lead visitors to nothing. */
export function LeadsHere({ path }: { path: string }) {
  const { t } = useTranslation();
  const q = useSources(path);
  if (q.isPending)
    return (
      <p role="status" className="text-[13.5px] text-faint">
        {t('cms.links.leads.asking')}
      </p>
    );
  if (q.isError || q.data.meta.total === 0) return null;
  const { data, meta } = q.data;
  return (
    <SourcesNote
      title={t('cms.links.leads.warn', { count: meta.total })}
      sources={data}
      total={meta.total}
    />
  );
}
