import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useBlocker } from 'react-router';
import { ConfirmDialog } from './Dialog';

/**
 * Asks before the page is left with something unsaved on it: by a link, the browser's own back, or
 * closing the tab. One a page (`SaveBar` has it).
 */
export function LeaveGuard({
  dirty,
  busy,
  wholeAddress = false,
}: {
  dirty: boolean;
  /** A save on its way may lead to another page itself (a new record's own). */
  busy: boolean;
  /** Its search too says what is open here (a tab, the page picked): changing that leaves it as well. */
  wholeAddress?: boolean;
}) {
  const { t } = useTranslation();
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty &&
      !busy &&
      (currentLocation.pathname !== nextLocation.pathname ||
        (wholeAddress && currentLocation.search !== nextLocation.search)),
  );
  useEffect(() => {
    if (!dirty) return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', stay);
    return () => window.removeEventListener('beforeunload', stay);
  }, [dirty]);
  return (
    <ConfirmDialog
      open={blocker.state === 'blocked'}
      title={t('common.unsaved.title')}
      text={t('common.unsaved.text')}
      confirm={t('common.unsaved.confirm')}
      onConfirm={() => blocker.proceed?.()}
      onClose={() => blocker.reset?.()}
    />
  );
}
