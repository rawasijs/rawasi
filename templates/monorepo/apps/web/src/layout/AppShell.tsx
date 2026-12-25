import { useEffect, useRef, useState } from 'react';
// rawasi:feature cms
import { useCan } from '@rawasi/react-hooks';
import { useQuery } from '@tanstack/react-query';
// rawasi:end cms
import { useTranslation } from 'react-i18next';
import { Outlet, useMatches } from 'react-router';
// rawasi:feature cms
import { api } from '@/api/client';
import { keys } from '@/api/keys';
// rawasi:end cms
import { Icon } from '@/components/Icon';
// rawasi:feature notifications
import { NotificationBell } from '@/features/notifications/NotificationBell';
// rawasi:end notifications
import { usePreference } from '@/lib/preference';
import { AppearanceMenu } from './AppearanceMenu';
import { CommandMenu } from './CommandMenu';
import { Sidebar } from './Sidebar';

/**
 * The frame every page sits in: the menu beside it (a drawer on a phone, icons only when folded)
 * and the bar above it with the search.
 */
export function AppShell() {
  const { t } = useTranslation();
  const [folded, setRail] = usePreference('app.rail', false);
  // A page that needs the whole screen (the page builder): the menu as icons, no bar above it.
  const focus = useMatches().some((m) => (m.handle as { focus?: boolean } | undefined)?.focus);
  const rail = folded || focus;
  const [drawer, setDrawer] = useState(false);
  const [finding, setFinding] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // By the key's place: an Arabic keyboard writes «ن» there.
      if (!(e.metaKey || e.ctrlKey) || e.code !== 'KeyK') return;
      e.preventDefault();
      setFinding((x) => !x);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="flex min-h-screen bg-ground">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2"
      >
        {t('nav.skip')}
      </a>
      <div
        className={`sticky top-0 hidden h-dvh shrink-0 lg:block print:hidden ${rail ? 'w-[68px]' : 'w-[252px]'}`}
      >
        <Sidebar rail={rail} onRail={focus ? undefined : setRail} />
      </div>
      <Drawer open={drawer} onClose={() => setDrawer(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        {focus ? (
          <main id="main" className="flex h-dvh min-w-0 flex-col">
            <Outlet />
          </main>
        ) : (
          <>
            <header className="sticky top-0 z-30 flex h-15 shrink-0 items-center gap-1.5 border-b border-line bg-surface px-3 sm:px-5 print:hidden">
              <button
                type="button"
                onClick={() => setDrawer(true)}
                aria-label={t('shell.openMenu')}
                className="flex size-11 shrink-0 items-center justify-center rounded-[10px] text-muted hover:bg-sunken lg:hidden"
              >
                <Icon name="menu" />
              </button>
              <button
                type="button"
                onClick={() => setFinding(true)}
                className="flex min-h-10 min-w-0 flex-1 items-center gap-2.5 rounded-[10px] bg-sunken px-3 text-start text-faint hover:text-ink sm:max-w-[400px]"
              >
                <Icon name="search" size={18} />
                <span className="truncate">{t('shell.findHint')}</span>
                <kbd
                  dir="ltr"
                  aria-hidden="true"
                  className="ms-auto hidden rounded-md border border-line-strong px-1.5 font-sans text-[13px] sm:inline"
                >
                  ⌘K
                </kbd>
              </button>
              <div className="ms-auto flex shrink-0 items-center gap-0.5">
                {/* rawasi:feature cms */}
                <SiteLink />
                {/* rawasi:end cms */}
                <AppearanceMenu />
                {/* rawasi:feature notifications */}
                <NotificationBell />
                {/* rawasi:end notifications */}
              </div>
            </header>
            <main
              id="main"
              // Not stretched to the screen's height: a part of it that may grow would grow to fill it.
              className="flex w-full min-w-0 flex-col gap-5 px-4 pt-6 pb-12 sm:px-7 2xl:px-10"
            >
              <Outlet />
            </main>
          </>
        )}
      </div>
      <CommandMenu open={finding} onClose={() => setFinding(false)} />
    </div>
  );
}

/** The menu on a phone: over the page, from its side; choosing a page, Escape or a tap outside closes it. */
function Drawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal?.();
    if (!open && d.open) d.close?.();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      aria-label={t('nav.label')}
      className="ms-0 me-auto h-dvh max-h-none w-[min(300px,86vw)] max-w-none bg-nav p-0 backdrop:bg-black/50"
    >
      {open && <Sidebar onNavigate={onClose} />}
    </dialog>
  );
}
// rawasi:feature cms

/** The public site, for those who may see its settings (they say where it is). */
function SiteLink() {
  const { t } = useTranslation();
  const { can } = useCan();
  const q = useQuery({
    queryKey: keys.cms.settings,
    queryFn: api.cms.settings.get,
    enabled: can('cms-settings:view'),
  });
  if (!q.data?.siteUrl) return null;
  return (
    <a
      href={q.data.siteUrl}
      target="_blank"
      rel="noreferrer"
      title={t('shell.openSite')}
      className="flex size-11 items-center justify-center gap-2 rounded-[10px] font-semibold text-brand no-underline hover:bg-brand-wash sm:size-auto sm:min-h-10 sm:px-3"
    >
      <Icon name="external" size={18} />
      <span className="max-sm:sr-only">{t('shell.openSite')}</span>
    </a>
  );
}
// rawasi:end cms
