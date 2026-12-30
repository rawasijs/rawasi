import { useTranslation } from 'react-i18next';
import type { Article } from '@starter/api-types';

/** Where an article's idea came from, in words; nothing before one is chosen. */
export function useOrigin(a: Pick<Article, 'origin' | 'sourceName'>): string | null {
  const { t } = useTranslation();
  if (!a.origin) return null;
  const named = a.origin === 'link' || a.origin === 'topics';
  if (named && !a.sourceName) return t('articles.origins.gone');
  return t(`articles.origins.${a.origin}`, { name: a.sourceName ?? '' });
}
