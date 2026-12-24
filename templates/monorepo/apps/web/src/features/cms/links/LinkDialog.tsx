import { useId, useState, type KeyboardEvent, type ReactNode } from 'react';
import { readLink, writeLink, type LinkParts, type SiteContact } from '@rawasi/cms';
import { useDebouncedValue } from '@rawasi/react-hooks';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { LinkTarget } from '@starter/api-types';
import { SITE_LOCALES } from '@starter/shared';
import { api } from '@/api/client';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Dialog } from '@/components/Dialog';
import { Field, Input, Textarea } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { SearchList } from '@/components/SearchList';
import { Segments } from '../components/Choice';
import { useSections, useSite } from '../useSite';
import { LinkSummary } from './LinkSummary';
import { useLinksHere } from './context';
import { targetKey } from './queries';
import { insideSite } from './site-address';
import { KIND_ICONS, useLinkWords, WAY_ICONS, WAYS, type Way } from './words';

export interface PickedLink {
  href: string;
  /** What was picked, by its name: words for a link that has none yet. */
  title: string | null;
}

/** Where a link leads, chosen by what a person knows: a page's name, a number, a pasted address. */
export function LinkDialog({
  open,
  title,
  onClose,
  ...picker
}: {
  open: boolean;
  title?: string;
  onClose: () => void;
} & PickerProps) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} size="medium" title={title ?? t('cms.links.title')} onClose={onClose}>
      <Picker {...picker} onClose={onClose} />
    </Dialog>
  );
}

interface PickerProps {
  /** The link as it is now; empty for a new one. */
  value: string;
  ways?: readonly Way[];
  onPick: (picked: PickedLink) => void;
  /** Takes off a link that is there, where its own row has no button for it. */
  onClear?: () => void;
}

/** The dialog's last row, with a pane's own button in it. */
type Foot = (use?: ReactNode) => ReactNode;

function Picker({
  value,
  ways = WAYS,
  onPick,
  onClear,
  onClose,
}: PickerProps & { onClose: () => void }) {
  const { t } = useTranslation();
  const { locale, places } = useLinksHere();
  const now = readLink(value);
  const offered = ways.filter((w) => w !== 'place' || places?.some((p) => p.offered));
  // One the page may not carry was typed by hand once: it is mended where it is seen whole.
  const first: Way = now?.kind ?? (value.trim() ? 'web' : 'site');
  const [way, setWay] = useState<Way>(offered.includes(first) ? first : 'site');
  const write = (parts: LinkParts, title: string | null = null) => {
    const href = writeLink(parts);
    if (href) onPick({ href, title });
  };
  /** The last row: what leaves the dialog, then the button that takes what was written. */
  const foot: Foot = (use) => (
    <div className="flex flex-wrap justify-end gap-2.5">
      {onClear && (
        <Button variant="ghost" icon="trash" className="me-auto text-danger" onClick={onClear}>
          {t('cms.links.clear')}
        </Button>
      )}
      <Button variant={use ? 'secondary' : 'ghost'} onClick={onClose}>
        {t('common.cancel')}
      </Button>
      {use}
    </div>
  );
  return (
    <>
      <div
        role="radiogroup"
        aria-label={t('cms.links.way')}
        className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap"
      >
        {offered.map((w) => (
          <button
            key={w}
            type="button"
            role="radio"
            aria-checked={w === way}
            onClick={() => setWay(w)}
            className={`flex min-h-11 flex-col items-center justify-center gap-1 rounded-[11px] border px-2 py-2 text-[13px] font-semibold sm:flex-row sm:gap-2 sm:px-3 ${w === way ? 'border-brand bg-brand-wash text-brand' : 'border-line-strong text-ink-2 hover:bg-sunken'}`}
          >
            <Icon name={WAY_ICONS[w]} size={18} />
            {t(`cms.links.ways.${w}`)}
          </button>
        ))}
      </div>
      {way === 'site' ? (
        <SitePages
          value={now?.kind === 'site' ? now.path : null}
          onPick={(target) => write({ kind: 'site', path: target.path }, target.title)}
        />
      ) : way === 'place' ? (
        <Places
          value={now?.kind === 'place' ? now.anchor : null}
          onPick={(anchor, title) => write({ kind: 'place', anchor }, title)}
        />
      ) : way === 'whatsapp' ? (
        <Reach
          contact="whatsapp"
          value={now?.kind === 'whatsapp' ? now.number : ''}
          message={now?.kind === 'whatsapp' ? now.text : ''}
          partsOf={(number, text) => ({ kind: 'whatsapp', number, text })}
          onPick={(parts) => write(parts, t(`cms.links.titles.${locale}.whatsapp`))}
          foot={foot}
        />
      ) : way === 'phone' ? (
        <Reach
          contact="phone"
          value={now?.kind === 'phone' ? now.number : ''}
          partsOf={(number) => ({ kind: 'phone', number })}
          onPick={(parts) => write(parts, t(`cms.links.titles.${locale}.phone`))}
          foot={foot}
        />
      ) : way === 'email' ? (
        <Reach
          contact="email"
          value={now?.kind === 'email' ? now.address : ''}
          partsOf={(address) => ({ kind: 'email', address })}
          onPick={(parts) => write(parts, t(`cms.links.titles.${locale}.email`))}
          foot={foot}
        />
      ) : (
        <Elsewhere
          value={now?.kind === 'web' || !now ? value : ''}
          onPick={(href, title) => onPick({ href, title })}
          foot={foot}
        />
      )}
      {(way === 'site' || way === 'place') && foot()}
    </>
  );
}

/** The site's pages, posts and categories, found by their names in either of its languages. */
function SitePages({
  value,
  onPick,
}: {
  value: string | null;
  onPick: (target: LinkTarget) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const client = useQueryClient();
  const { problemOf } = useLinkWords();
  const [locale, setLocale] = useState(useLinksHere().locale);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] text-muted">{t('cms.links.siteHint')}</p>
        <Segments
          label={t('cms.language')}
          value={locale}
          onChange={setLocale}
          options={SITE_LOCALES.map((l) => ({ value: l, label: t(`cms.locales.${l}`) }))}
        />
      </div>
      <SearchList<LinkTarget>
        key={locale}
        id={id}
        label={t('cms.links.ways.site')}
        value={value}
        searchPlaceholder={t('cms.links.search')}
        fetchPage={({ search, page, limit }) => api.cms.links.list({ search, page, limit, locale })}
        getId={(target) => target.path}
        render={(target) => {
          const problem = problemOf(target.state, target.kind);
          return {
            primary: (
              <span className="flex min-w-0 items-center gap-2.5 py-1">
                <Icon
                  name={KIND_ICONS[target.kind]}
                  size={18}
                  className={`shrink-0 ${target.path === value ? 'text-brand' : 'text-muted'}`}
                />
                <span className="flex min-w-0 flex-col leading-snug">
                  <bdi className={target.path === value ? 'font-semibold text-brand' : ''}>
                    {target.title}
                  </bdi>
                  <span className="flex min-w-0 gap-1.5 text-[12px] text-faint">
                    {t(`cms.links.kinds.${target.kind}`)}
                    <bdi dir="ltr" className="truncate">
                      {target.path}
                    </bdi>
                  </span>
                </span>
              </span>
            ),
            secondary: problem && <Chip tone={problem.tone}>{problem.text}</Chip>,
          };
        }}
        onPick={(target) => {
          // The field then says its name at once, with nothing to ask.
          client.setQueryData(targetKey(target.path), target);
          onPick(target);
        }}
        className="h-[min(46vh,340px)]"
      />
    </div>
  );
}

/** The parts of the page itself: pressing the button moves the page to one. */
function Places({
  value,
  onPick,
}: {
  value: string | null;
  onPick: (anchor: string, title: string) => void;
}) {
  const { t } = useTranslation();
  const { places, anchorOf } = useLinksHere();
  const offered = (places ?? []).filter((p) => p.offered);
  return (
    <div className="flex flex-col gap-2">
      <p className="text-[13px] text-muted">{t('cms.links.placeHint')}</p>
      <ul className="flex max-h-[min(52vh,400px)] flex-col overflow-y-auto">
        {offered.map((place) => {
          const chosen = value !== null && place.anchor === value;
          return (
            <li key={place.id}>
              <button
                type="button"
                aria-current={chosen || undefined}
                onClick={() => onPick(anchorOf(place.id), place.gist || place.name)}
                className={`flex min-h-12 w-full items-center gap-2.5 rounded-lg px-2.5 text-start hover:bg-brand-wash ${chosen ? 'bg-brand-wash' : ''}`}
              >
                <Icon name="steps" size={18} className="shrink-0 text-muted" />
                <span className="flex min-w-0 flex-col leading-snug">
                  <span className="truncate font-medium">{place.name}</span>
                  {place.gist && (
                    <span className="truncate text-[12.5px] text-faint">{place.gist}</span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Enter in a field presses the choice, and never the save of the form the dialog stands in. */
const onEnter = (run: () => void) => (e: KeyboardEvent<HTMLInputElement>) => {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  run();
};

/** The site's own number or address, which follows its settings, or another written here. */
function Reach({
  contact,
  value,
  message: started,
  partsOf,
  onPick,
  foot,
}: {
  contact: SiteContact;
  /** Another than the site's; empty for the site's own. */
  value: string;
  /** The message a WhatsApp chat starts with; left out where there is none. */
  message?: string;
  partsOf: (value: string, message: string) => LinkParts;
  onPick: (parts: LinkParts) => void;
  foot: Foot;
}) {
  const { t } = useTranslation();
  const id = useId();
  const site = useSite().data;
  const mine = site?.[contact];
  const [other, setOther] = useState(value !== '');
  const [typed, setTyped] = useState(value);
  const [message, setMessage] = useState(started ?? '');
  const parts = partsOf(other ? typed : '', message.trim());
  const whole = (!other || typed.trim() !== '') && writeLink(parts) !== null;
  const use = () => whole && onPick(parts);
  const choice = (on: boolean, children: ReactNode) => (
    <label
      className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-[11px] border px-3 py-2 ${other === on ? 'border-brand bg-brand-wash' : 'border-line-strong'}`}
    >
      <input
        type="radio"
        name={`${id}-whose`}
        checked={other === on}
        onChange={() => setOther(on)}
        className="size-4 shrink-0 accent-brand"
      />
      <span className="flex min-w-0 flex-col">{children}</span>
    </label>
  );
  return (
    <div className="flex flex-col gap-3">
      <div role="radiogroup" aria-label={t(`cms.links.ways.${contact}`)} className="grid gap-2">
        {choice(
          false,
          <>
            <span className="font-medium">{t(`cms.links.reach.${contact}.own`)}</span>
            {mine ? (
              <bdi dir="ltr" className="text-end text-[13px] text-muted">
                {mine}
              </bdi>
            ) : (
              site && (
                <span className="text-[13px] text-amber">
                  {t('cms.links.notSetYet')}{' '}
                  <Link to="/cms/settings" className="font-semibold text-brand">
                    {t('cms.links.toSettings')}
                  </Link>
                </span>
              )
            )}
          </>,
        )}
        {choice(true, <span className="font-medium">{t(`cms.links.reach.${contact}.other`)}</span>)}
      </div>
      {other && (
        <Field label={t(`cms.links.reach.${contact}.value`)}>
          {(p) => (
            <Input
              {...p}
              autoFocus
              dir="ltr"
              className="text-end"
              type={contact === 'email' ? 'email' : 'tel'}
              placeholder={contact === 'email' ? 'name@example.com' : '+966 5…'}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={onEnter(use)}
            />
          )}
        </Field>
      )}
      {started !== undefined && (
        <Field
          label={`${t('cms.links.message')} ${t('common.optional')}`}
          hint={t('cms.links.messageHint')}
        >
          {(p) => (
            <Textarea
              {...p}
              rows={2}
              maxLength={300}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          )}
        </Field>
      )}
      {foot(
        <Button disabled={!whole} onClick={use}>
          {t('cms.links.use')}
        </Button>,
      )}
    </div>
  );
}

/** An address pasted or typed. One of the site's own is kept as its page, and shown as it. */
function Elsewhere({
  value,
  onPick,
  foot,
}: {
  value: string;
  onPick: (href: string, title: string | null) => void;
  foot: Foot;
}) {
  const { t } = useTranslation();
  const siteUrl = useSections().data?.siteUrl;
  const [typed, setTyped] = useState(value);
  const href = typed.trim()
    ? writeLink({ kind: 'web', url: insideSite(typed, siteUrl) ?? typed })
    : null;
  // What it opens is asked once the person stops typing.
  const settled = useDebouncedValue(href ?? '', 400);
  const use = () => href && onPick(href, null);
  return (
    <div className="flex flex-col gap-3">
      <Field
        label={t('cms.links.address')}
        hint={t('cms.links.addressHint')}
        error={typed.trim() && !href ? t('cms.links.invalid') : undefined}
      >
        {(p) => (
          <Input
            {...p}
            autoFocus
            dir="ltr"
            className="text-end"
            inputMode="url"
            placeholder="https://"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={onEnter(use)}
          />
        )}
      </Field>
      {settled && settled === href && (
        <div className="flex min-h-12 items-center rounded-[11px] bg-sunken px-3 py-1.5">
          <LinkSummary href={settled} />
        </div>
      )}
      {foot(
        <Button disabled={!href} onClick={use}>
          {t('cms.links.use')}
        </Button>,
      )}
    </div>
  );
}
