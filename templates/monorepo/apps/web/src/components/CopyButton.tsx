import { useTranslation } from 'react-i18next';
import { Button } from './Button';
import { useToast } from './useToast';

/** Copies a link, and says so. */
export function CopyButton({
  text,
  children,
  said,
  label,
  variant = 'secondary',
}: {
  text: string;
  children: string;
  /** What is said once copied, instead of «نُسخ». */
  said?: string;
  /** What is copied, for screen readers, where the words alone do not say it. */
  label?: string;
  variant?: 'secondary' | 'outline' | 'ghost' | 'primary';
}) {
  const { t } = useTranslation();
  const toast = useToast();
  return (
    <Button
      variant={variant}
      icon="copy"
      aria-label={label}
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(() => toast(said ?? t('common.copied')));
      }}
    >
      {children}
    </Button>
  );
}
