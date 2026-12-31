import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRouteError } from 'react-router';
import { Button, ButtonLink } from '@/components/Button';
import { IconTile } from '@/components/Icon';
import { Skeleton } from '@/components/States';
// rawasi:feature accounts
import { useReport } from '@/lib/useReport';
// rawasi:end accounts
import { PageLoadError, reloadOnce } from '@/lib/loadPage';

/**
 * In a page's place when it cannot be shown, the menu still beside it. One whose file did not
 * arrive is first loaded again by itself; it is said only when that did not help.
 */
export function PageError() {
  const { t } = useTranslation();
  const error = useRouteError();
  const notLoaded = error instanceof PageLoadError;
  const [trying, setTrying] = useState(notLoaded);
  // rawasi:feature accounts
  useReport(error, notLoaded);
  // rawasi:end accounts

  useEffect(() => {
    if (!notLoaded) return;
    let gone = false;
    void reloadOnce().then((reloading) => {
      if (!reloading && !gone) setTrying(false);
    });
    return () => {
      gone = true;
    };
  }, [error, notLoaded]);

  if (notLoaded && trying) return <Skeleton rows={6} />;
  return (
    <div role="alert" className="flex flex-col items-center gap-3 px-4 py-12 text-center">
      <IconTile name="alert" size="lg" />
      <h1 className="font-display text-[22px] font-semibold">
        {t(notLoaded ? 'pageError.notLoaded' : 'pageError.broken')}
      </h1>
      <p className="max-w-md text-muted">
        {t(notLoaded ? 'pageError.notLoadedText' : 'pageError.brokenText')}
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-2.5">
        <Button onClick={() => location.reload()}>{t('pageError.reload')}</Button>
        {/* The app from its start: after a release, the files it holds are the old ones. */}
        <ButtonLink to="/" reloadDocument variant="secondary">
          {t('notFound.home')}
        </ButtonLink>
      </div>
    </div>
  );
}

/** The same with nothing around it: the sign-in pages, or the frame itself. */
export function AppError() {
  return (
    <main className="flex min-h-dvh flex-col justify-center bg-ground">
      <PageError />
    </main>
  );
}
