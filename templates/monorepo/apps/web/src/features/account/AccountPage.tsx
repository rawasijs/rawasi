import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/Layout';
import { PasskeysCard } from './PasskeysCard';
import { PasswordCard } from './PasswordCard';
import { SessionsCard } from './SessionsCard';
import { TwoFactorCard } from './TwoFactorCard';

/** My own account: the password, its passkeys, two-step sign-in, the devices signed in. */
export function AccountPage() {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader title={t('account.title')} subtitle={t('account.subtitle')} />
      <div className="flex flex-wrap items-start gap-4">
        <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-4">
          <PasskeysCard />
          <TwoFactorCard />
          <PasswordCard />
        </div>
        <SessionsCard />
      </div>
    </>
  );
}
