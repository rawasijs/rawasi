import { useTranslation } from 'react-i18next';
import { ScreenHeader, ScrollScreen, TabScreen, Text } from '@/components/common';
// rawasi:feature organizations
import { Places } from '@/components/features/home/Places';
import { useActiveOrganization } from '@/hooks/useSession';
// rawasi:end organizations
// rawasi:feature accounts
import { useSession } from '@/hooks/useSession';
// rawasi:end accounts

/**
 * The home tab (with accounts: who is signed in; with organizations, the one they act in and its
 * places).
 */
export default function HomeScreen() {
  const { t } = useTranslation();
  // rawasi:feature accounts
  const { user } = useSession();
  // rawasi:end accounts
  // rawasi:feature organizations
  const { active } = useActiveOrganization();
  // rawasi:end organizations
  // The greeting by name when someone is signed in.
  const title = [
    // rawasi:feature accounts
    user && t('home.greeting', { name: user.name }),
    // rawasi:end accounts
    t('home.welcome'),
  ].find(Boolean)!;
  const subtitle = [
    // rawasi:feature organizations
    active?.name,
    // rawasi:end organizations
    t('app.name'),
  ].find(Boolean);
  return (
    <TabScreen>
      <ScrollScreen>
        <ScreenHeader title={title} subtitle={subtitle} />
        <Text color="muted">{t('home.subtitle')}</Text>
        {/* rawasi:feature organizations */}
        <Places />
        {/* rawasi:end organizations */}
      </ScrollScreen>
    </TabScreen>
  );
}
