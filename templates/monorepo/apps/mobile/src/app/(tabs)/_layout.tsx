import type { ColorValue } from 'react-native';
import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '@/components/common';
// rawasi:feature organizations
import { useCan } from '@/hooks/useSession';
// rawasi:end organizations
import { colors, fonts } from '@/theme';

/** The label's line, and the bar's height around it: paddings, the icon's place (29) and the label. */
const LABEL_LINE = 20;
const BAR_HEIGHT = 6 + 8 + 5 + 29 + LABEL_LINE + 5;

const tab = (icon: IconName) => ({
  tabBarIcon: ({ color }: { color: ColorValue }) => <Icon name={icon} tint={color} size={24} />,
});

/**
 * The places people go most (with accounts, the rest under «المزيد»). A tab shows to those it
 * opens for.
 */
export default function TabsLayout() {
  const { t } = useTranslation();
  // rawasi:feature organizations
  const { can } = useCan();
  // rawasi:end organizations
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.faint,
        // Arabic letters reach lower and higher than Latin ones: the label gets a tall line, and
        // the bar room for it under the icon (the label is one clipped line: too short a box cuts
        // the dots under ي and the tail of ص).
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 11, lineHeight: LABEL_LINE },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.line,
          height: BAR_HEIGHT + insets.bottom,
          paddingTop: 6,
          paddingBottom: insets.bottom + 8,
        },
        sceneStyle: { backgroundColor: colors.ground },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('mobile.tabs.home'), ...tab('dashboard') }} />
      {/* rawasi:feature organizations */}
      <Tabs.Screen
        name="members"
        options={{
          title: t('mobile.tabs.users'),
          ...tab('users'),
          href: can('members:view') ? undefined : null,
        }}
      />
      {/* rawasi:end organizations */}
      {/* rawasi:feature accounts */}
      <Tabs.Screen name="more" options={{ title: t('mobile.tabs.more'), ...tab('more') }} />
      {/* rawasi:end accounts */}
    </Tabs>
  );
}
