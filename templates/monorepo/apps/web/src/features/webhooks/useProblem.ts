import { useTranslation } from 'react-i18next';

/** Why a try did not arrive, in words. */
export function useProblem() {
  const { t } = useTranslation();
  return (problem: string | null, status: number | null): string => {
    if (problem === 'timeout' || problem === 'network' || problem === 'redirect')
      return t(`webhooks.problems.${problem}`);
    if (problem === 'turned_off') return t('webhooks.problems.off');
    if (problem?.startsWith('url_not_allowed')) return t('webhooks.problems.address');
    return t('webhooks.problems.http', { status: status ?? '' });
  };
}
