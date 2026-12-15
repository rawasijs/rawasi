import { useTranslation } from 'react-i18next';
import { ButtonLink } from '@/components/Button';
import { PageHeader } from '@/components/Layout';

export function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader title={t('notFound.title')} subtitle={t('notFound.text')} />
      <div>
        <ButtonLink to="/">{t('notFound.home')}</ButtonLink>
      </div>
    </>
  );
}
