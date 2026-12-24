import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '@/lib/errors';
import { Button } from './Button';
import { IconTile, type IconName } from './Icon';

/** Grey bars in the shape of what is coming. */
export function Skeleton({ rows = 5 }: { rows?: number }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-2 p-4" aria-busy="true" aria-label={t('common.loading')}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-10 animate-pulse rounded-lg bg-line-soft" />
      ))}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useTranslation();
  return (
    <div role="alert" className="flex flex-col items-center gap-3 px-4 py-10 text-center">
      <p className="font-semibold">{t('errors.load')}</p>
      <p className="text-sm text-muted">{errorMessage(error)}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          {t('common.retry')}
        </Button>
      )}
    </div>
  );
}

export function EmptyState({
  children,
  action,
  icon,
}: {
  children: ReactNode;
  action?: ReactNode;
  /** What the list is of. */
  icon?: IconName;
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-12 text-center text-muted">
      {icon && <IconTile name={icon} size="lg" />}
      <p className="max-w-md">{children}</p>
      {action}
    </div>
  );
}

/** An error from a form submit, under the form. */
export function FormError({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <p role="alert" className="rounded-[10px] bg-danger-soft px-3 py-2.5 text-[13.5px] text-danger">
      {errorMessage(error)}
    </p>
  );
}
