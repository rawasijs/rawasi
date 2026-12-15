import { useTranslation } from 'react-i18next';
import { Outlet } from 'react-router';
import { Sidebar } from './Sidebar';

/** The menu beside the page on a wide screen, above it on a phone. */
export function AppShell() {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-screen flex-wrap bg-ground">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:start-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2"
      >
        {t('nav.skip')}
      </a>
      <div className="flex-[1_1_232px] border-e border-line bg-surface">
        <Sidebar />
      </div>
      <main
        id="main"
        className="flex min-w-0 flex-[999_1_560px] flex-col gap-5 px-4 pt-7 pb-12 sm:px-7"
      >
        <Outlet />
      </main>
    </div>
  );
}
