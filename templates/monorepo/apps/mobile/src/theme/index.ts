import { Platform, type ViewStyle } from 'react-native';
import { IBMPlexSansArabic_400Regular } from '@expo-google-fonts/ibm-plex-sans-arabic/400Regular';
import { IBMPlexSansArabic_500Medium } from '@expo-google-fonts/ibm-plex-sans-arabic/500Medium';
import { IBMPlexSansArabic_600SemiBold } from '@expo-google-fonts/ibm-plex-sans-arabic/600SemiBold';
import { IBMPlexSansArabic_700Bold } from '@expo-google-fonts/ibm-plex-sans-arabic/700Bold';
import { ReadexPro_600SemiBold } from '@expo-google-fonts/readex-pro/600SemiBold';
import { ReadexPro_700Bold } from '@expo-google-fonts/readex-pro/700Bold';
import { colors, radii, type ColorName } from '@starter/tokens';

export { colors, radii, type ColorName };

/** The font files, loaded once at start (`useFonts`). */
export const fontAssets = {
  IBMPlexSansArabic_400Regular,
  IBMPlexSansArabic_500Medium,
  IBMPlexSansArabic_600SemiBold,
  IBMPlexSansArabic_700Bold,
  ReadexPro_600SemiBold,
  ReadexPro_700Bold,
};

/**
 * A custom font has one file per weight, so the weight is chosen by family (Android does not
 * synthesise bold): IBM Plex Sans Arabic for text, Readex Pro for titles and figures.
 */
export const fonts = {
  regular: 'IBMPlexSansArabic_400Regular',
  medium: 'IBMPlexSansArabic_500Medium',
  semibold: 'IBMPlexSansArabic_600SemiBold',
  bold: 'IBMPlexSansArabic_700Bold',
  display: 'ReadexPro_600SemiBold',
  displayBold: 'ReadexPro_700Bold',
} as const;
export type FontName = keyof typeof fonts;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const;

/** Text sizes: a caption, small print, body, a lead line, titles. */
export const size = { caption: 12, small: 13, body: 15, lead: 17, title: 22, large: 28 } as const;

/** The ink, faded, behind a sheet. */
export const overlay = 'rgba(20, 27, 43, 0.38)';

/** The lift of a card: a hairline on Android, a soft shadow on iOS and the web. */
export const lifted: ViewStyle =
  Platform.select<ViewStyle>({
    ios: {
      shadowColor: colors.ink,
      shadowOpacity: 0.05,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 2 },
    },
    android: { elevation: 1 },
    default: { boxShadow: '0 1px 3px rgba(20, 27, 43, 0.06)' },
  }) ?? {};
