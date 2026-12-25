import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import type { EntryState } from './useEntry';

/** Beside a save refused because someone else saved meanwhile: the entry as they left it. */
export function OpenAgain({ state }: { state: EntryState }) {
  const { t } = useTranslation();
  return (
    <Button variant="secondary" onClick={() => void state.reload()}>
      {t('cms.editor.reload')}
    </Button>
  );
}
