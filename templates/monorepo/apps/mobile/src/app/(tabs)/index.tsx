import { useTranslation } from 'react-i18next';
import { ScreenHeader, ScrollScreen, TabScreen, Text } from '@/components/common';
// rawasi:feature organizations
import { Places } from '@/components/features/home/Places';
import { useActiveOrganization } from '@/hooks/useSession';
// rawasi:end organizations
import { useSession } from '@/hooks/useSession';

/** The home tab: who is signed in (with organizations, the one they act in and its places). */
export default function HomeScreen() {
  const { t } = useTranslation();
  const { user } = useSession();
  // rawasi:feature organizations
  const { active } = useActiveOrganization();
  // rawasi:end organizations
  const subtitle = [
    // rawasi:feature organizations
    active?.name,
    // rawasi:end organizations
    t('app.name'),
  ].find(Boolean);
  return (
    <TabScreen>
      <ScrollScreen>
        <ScreenHeader title={t('home.greeting', { name: user?.name ?? '' })} subtitle={subtitle} />
        <Text color="muted">{t('home.subtitle')}</Text>
        {/* rawasi:feature organizations */}
        <Places />
        {/* rawasi:end organizations */}
      </ScrollScreen>
    </TabScreen>
  );
}
