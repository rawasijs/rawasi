import '@/i18n';

import { useEffect } from 'react';
import { I18nManager, Platform, StyleSheet, View } from 'react-native';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ToastProvider } from '@/components/common';
import { useSession } from '@/hooks/useSession';
import { refreshSession, session } from '@/services/api';
import { colors, fontAssets, fonts } from '@/theme';

// Arabic only, so right to left everywhere. Native builds start that way (expo-localization's
// `forcesRTL` in app.json); this covers a client built before it, and the web preview.
if (Platform.OS === 'web') {
  document.documentElement.dir = 'rtl';
  document.documentElement.lang = 'ar';
} else if (!I18nManager.isRTL) {
  I18nManager.allowRTL(true);
  I18nManager.forceRTL(true);
}

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded] = useFonts(fontAssets);
  const { status } = useSession();

  // A fresh launch: the stored refresh token buys an access token and says who is signed in.
  useEffect(() => {
    if (status !== 'unknown') return;
    refreshSession()
      .then((token) => {
        if (!token) session.end();
      })
      .catch(() => session.end());
  }, [status]);

  const ready = fontsLoaded && status !== 'unknown';
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);
  if (!ready) return null;

  const signedIn = status === 'signed-in';
  return (
    // The page's direction does not reach react-native-web's styles: it reads a parent's `dir`, so
    // start and end (margins, a switch's thumb) resolve right to left in the web preview too.
    <View style={styles.root} dir={Platform.OS === 'web' ? 'rtl' : undefined}>
      <SafeAreaProvider>
        <ToastProvider>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerTitleStyle: { fontFamily: fonts.semibold, color: colors.ink },
              headerTintColor: colors.brand,
              headerStyle: { backgroundColor: colors.ground },
              headerShadowVisible: false,
              headerBackButtonDisplayMode: 'minimal',
              contentStyle: { backgroundColor: colors.ground },
            }}
          >
            <Stack.Protected guard={signedIn}>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              {/* rawasi:feature organizations */}
              <Stack.Screen name="members/form" options={{ presentation: 'modal', title: '' }} />
              <Stack.Screen name="members/invite" options={{ presentation: 'modal', title: '' }} />
              {/* rawasi:end organizations */}
              <Stack.Screen name="account/password" options={{ title: '' }} />
              <Stack.Screen name="account/two-factor" options={{ title: '' }} />
              <Stack.Screen name="account/devices" options={{ title: '' }} />
              {/* rawasi:screens — `pnpm rawasi make:page` adds each page's screens above this line */}
            </Stack.Protected>
            <Stack.Protected guard={!signedIn}>
              <Stack.Screen name="sign-in" options={{ headerShown: false }} />
              <Stack.Screen name="forgot-password" options={{ title: '' }} />
            </Stack.Protected>
          </Stack>
        </ToastProvider>
      </SafeAreaProvider>
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
