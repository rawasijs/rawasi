import { useTranslation } from 'react-i18next';
import type { CmsPageSummary } from '@starter/api-types';
import { publishTone } from '@starter/shared';
import { Chip } from '@/components/Chip';

type State = CmsPageSummary['state'];

/** Where a page or a post stands, in words on its tint. */
export function StateChip({ state }: { state: State }) {
  const { t } = useTranslation();
  return <Chip tone={publishTone(state)}>{t(`cms.states.${state}`)}</Chip>;
}
