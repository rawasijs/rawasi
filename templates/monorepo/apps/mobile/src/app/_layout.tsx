import '@/i18n';

import { useEffect } from 'react';
// rawasi:feature accounts
import { useState } from 'react';
// rawasi:end accounts
import { I18nManager, Platform, StyleSheet, View } from 'react-native';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ToastProvider } from '@/components/common';
// rawasi:feature accounts
import { useSession } from '@/hooks/useSession';
import { ErrorState } from '@/components/common';
import { resumeSession } from '@/services/api';
import { errorMessage } from '@/utils/errors';
// rawasi:end accounts
// rawasi:feature notifications
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { appRouteOf, registerPush } from '@/services/push';
// rawasi:end notifications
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
  // rawasi:feature accounts
  const { status } = useSession();

  // A fresh launch: the stored refresh token buys an access token and says who is signed in. No
  // network is no reason to sign out: it offers to try again.
  const [problem, setProblem] = useState<unknown>(null);
  const resume = () => {
    setProblem(null);
    resumeSession().catch(setProblem);
  };
  useEffect(() => {
    if (status === 'unknown') resumeSession().catch(setProblem);
  }, [status]);
  const signedIn = status === 'signed-in';
  // rawasi:end accounts
  // rawasi:feature notifications

  // Signed in: this phone gets the person's notifications as pushes, and a tap opens its screen.
  useEffect(() => {
    if (!signedIn) return;
    void registerPush().catch(() => undefined);
    const tapped = Notifications.addNotificationResponseReceivedListener((response) => {
      router.push(appRouteOf(response.notification.request.content.data?.link));
    });
    return () => tapped.remove();
  }, [signedIn]);
  // rawasi:end notifications

  // The splash stays until the fonts are in (with accounts, and who is signed in is known).
  const ready = [
    fontsLoaded,
    // rawasi:feature accounts
    status !== 'unknown' || problem !== null,
    // rawasi:end accounts
  ].every(Boolean);
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);
  if (!ready) return null;
  // rawasi:feature accounts
  if (status === 'unknown')
    return (
      <SafeAreaProvider>
        <View style={[styles.root, styles.center]}>
          <ErrorState message={errorMessage(problem)} onRetry={resume} />
        </View>
      </SafeAreaProvider>
    );
  // rawasi:end accounts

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
            {/* rawasi:feature accounts */}
            <Stack.Protected guard={signedIn}>
              {/* rawasi:end accounts */}
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              {/* rawasi:feature organizations */}
              <Stack.Screen name="members/form" options={{ presentation: 'modal', title: '' }} />
              <Stack.Screen name="members/invite" options={{ presentation: 'modal', title: '' }} />
              {/* rawasi:end organizations */}
              {/* rawasi:feature accounts */}
              <Stack.Screen name="account/password" options={{ title: '' }} />
              <Stack.Screen name="account/two-factor" options={{ title: '' }} />
              <Stack.Screen name="account/devices" options={{ title: '' }} />
              {/* rawasi:end accounts */}
              {/* rawasi:feature notifications */}
              <Stack.Screen name="notifications" options={{ title: '' }} />
              <Stack.Screen name="account/notifications" options={{ title: '' }} />
              {/* rawasi:end notifications */}
              {/* rawasi:feature approvals */}
              <Stack.Screen name="approvals/index" options={{ title: '' }} />
              <Stack.Screen name="approvals/[id]" options={{ title: '' }} />
              <Stack.Screen name="approvals/new" options={{ title: '' }} />
              {/* rawasi:end approvals */}
              {/* rawasi:feature cms */}
              <Stack.Screen name="site-messages/index" options={{ title: '' }} />
              <Stack.Screen name="site-messages/[id]" options={{ title: '' }} />
              {/* rawasi:end cms */}
              {/* rawasi:feature whatsapp */}
              <Stack.Screen name="whatsapp/index" options={{ title: '' }} />
              <Stack.Screen name="whatsapp/[contact]" options={{ title: '' }} />
              {/* rawasi:end whatsapp */}
              {/* rawasi:feature payment-links */}
              <Stack.Screen name="payment-links/index" options={{ title: '' }} />
              <Stack.Screen name="payment-links/[id]" options={{ title: '' }} />
              <Stack.Screen name="payment-links/new" options={{ title: '' }} />
              {/* rawasi:end payment-links */}
              {/* rawasi:feature invoicing */}
              <Stack.Screen name="invoicing/index" options={{ title: '' }} />
              <Stack.Screen name="invoicing/[id]" options={{ title: '' }} />
              {/* rawasi:end invoicing */}
              {/* rawasi:feature assistant */}
              <Stack.Screen name="assistant" options={{ title: '' }} />
              {/* rawasi:end assistant */}
              {/* rawasi:screens — `pnpm rawasi make:page` adds each page's screens above this line */}
              {/* rawasi:feature accounts */}
            </Stack.Protected>
            <Stack.Protected guard={!signedIn}>
              <Stack.Screen name="sign-in" options={{ headerShown: false }} />
              <Stack.Screen name="forgot-password" options={{ title: '' }} />
            </Stack.Protected>
            {/* rawasi:end accounts */}
          </Stack>
        </ToastProvider>
      </SafeAreaProvider>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  // rawasi:feature accounts
  center: { justifyContent: 'center', backgroundColor: colors.ground },
  // rawasi:end accounts
});
