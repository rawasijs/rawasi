import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { normalizeArabic } from '@rawasi/shared';
import { Icon, type IconName } from '@/components/Icon';
import { useQuickActions } from './actions';
import { useMenu } from './links';
// rawasi:feature accounts
import { useSettings } from './settings';
// rawasi:end accounts

const SHOWN = 9;

/**
 * «ابحث أو انتقل»: every page the person may open and the things they start most, by name, from
 * anywhere (⌘K, Ctrl K). Arrows move, Enter goes, Escape closes.
 */
export function CommandMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { t } = useTranslation();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    // jsdom has no showModal (see Dialog).
    if (open && !d.open) {
      if (typeof d.showModal === 'function') d.showModal();
      else d.setAttribute('open', '');
    }
    if (!open && d.open) {
      if (typeof d.close === 'function') d.close();
      else d.removeAttribute('open');
    }
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      // A click on the dialog itself is on what is behind its content.
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      aria-label={t('shell.find')}
      className="mx-auto mt-[12dvh] w-[calc(100%-32px)] max-w-[560px] overflow-hidden rounded-2xl border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/50"
    >
      {open && <Finder onClose={onClose} />}
    </dialog>
  );
}

function Finder({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { links, groups } = useMenu();
  const actions = useQuickActions();
  // rawasi:feature accounts
  const settings = useSettings();
  const inMenu = new Set([...links, ...groups.flatMap((g) => g.links)].map((l) => l.to));
  // rawasi:end accounts
  const [query, setQuery] = useState('');
  const [at, setAt] = useState(0);
  const id = useId();

  const all: { to: string; icon: IconName; name: string; where: string }[] = [
    ...links.map((l) => ({ ...l, name: t(`nav.${l.key}`), where: t('shell.page') })),
    ...groups.flatMap((g) =>
      g.links.map((l) => ({ ...l, name: t(`nav.${l.key}`), where: t(g.name) })),
    ),
    // rawasi:feature accounts
    // What the menu already names is not said twice.
    ...settings.flatMap((g) =>
      g.items
        .filter((x) => !inMenu.has(x.to))
        .map((x) => ({ ...x, name: t(`settings.items.${x.key}.name`), where: t('nav.settings') })),
    ),
    // rawasi:end accounts
    ...actions.map((a) => ({ ...a, name: t(a.name), where: t('shell.action') })),
  ];
  const wanted = normalizeArabic(query);
  // A name that starts with what was typed comes before one that only holds it.
  const starts = (x: { name: string }) => Number(normalizeArabic(x.name).startsWith(wanted));
  const found = all
    .filter((x) => normalizeArabic(x.name).includes(wanted))
    .sort((a, b) => starts(b) - starts(a))
    .slice(0, SHOWN);
  const go = (to: string) => {
    onClose();
    void navigate(to);
  };

  return (
    <>
      <div className="flex items-center gap-3 px-4">
        <Icon name="search" className="text-faint" />
        <input
          autoFocus
          role="combobox"
          aria-label={t('shell.find')}
          aria-expanded="true"
          aria-controls={id}
          aria-activedescendant={found[at] ? `${id}-${at}` : undefined}
          autoComplete="off"
          placeholder={t('shell.findHint')}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setAt(0);
          }}
          onKeyDown={(e) => {
            const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
            if (step) {
              e.preventDefault();
              setAt((at + step + found.length) % Math.max(1, found.length));
            }
            if (e.key === 'Enter' && found[at]) {
              e.preventDefault();
              go(found[at].to);
            }
          }}
          className="min-h-14 flex-1 bg-transparent text-base outline-none placeholder:text-faint"
        />
      </div>
      <ul id={id} role="listbox" aria-label={t('shell.find')} className="border-t border-line p-2">
        {found.map((x, i) => (
          <li
            key={`${x.to} ${x.name}`}
            id={`${id}-${i}`}
            role="option"
            aria-selected={i === at}
            onPointerMove={() => setAt(i)}
            onClick={() => go(x.to)}
            className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] px-3 ${i === at ? 'bg-brand-soft text-brand' : ''}`}
          >
            <Icon name={x.icon} size={18} />
            <span className="flex-1 font-medium">{x.name}</span>
            <span className={`text-[13px] ${i === at ? '' : 'text-faint'}`}>{x.where}</span>
          </li>
        ))}
      </ul>
      {found.length === 0 && (
        <p role="status" className="px-4 pb-6 text-center text-muted">
          {t('shell.nothing')}
        </p>
      )}
    </>
  );
}
