import { useTranslation } from 'react-i18next';
import { ButtonLink } from '@/components/Button';
import { AsideCard } from '@/components/records/RecordPage';

/** On a person's page: whether they do what their role gives or something else, and the way to it. */
export function AccessCard({
  to,
  own,
  everything,
  editable,
}: {
  to: string;
  /** How many permissions were given to them or taken from them. */
  own: number;
  /** An administrator, or an organization's owner. */
  everything: boolean;
  editable: boolean;
}) {
  const { t } = useTranslation();
  return (
    <AsideCard title={t('access.card')}>
      <p className="text-[13.5px] text-muted">
        {everything
          ? t('roles.ownerKeys')
          : own > 0
            ? t('access.ownOnTop', { count: own })
            : t('access.asRole')}
      </p>
      <ButtonLink to={to} variant="secondary" icon="lock" className="self-start">
        {t(editable ? 'access.change' : 'access.open')}
      </ButtonLink>
    </AsideCard>
  );
}
