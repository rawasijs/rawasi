import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import type { Href } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { api } from '@/services/api';

/** A notification that arrives while the app is open still shows, without a sound. */
Notifications.setNotificationHandler({
  handleNotification: () =>
    Promise.resolve({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
});

let registered: string | null = null;

/**
 * This phone gets the person's notifications as pushes: permission asked once, Expo's token sent to
 * the API. Nothing on the web preview, a simulator, or a build without an EAS project
 * (`extra.eas.projectId`, written by `eas init`).
 */
export async function registerPush(): Promise<string | null> {
  if (Platform.OS === 'web' || !Device.isDevice) return null;
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  const projectId = extra?.eas?.projectId;
  if (!projectId) return null;
  const asked = await Notifications.getPermissionsAsync();
  const granted = asked.granted || (await Notifications.requestPermissionsAsync()).granted;
  if (!granted) return null;
  if (Platform.OS === 'android')
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  await api.notifications.addDevice(token, Platform.OS === 'ios' ? 'ios' : 'android');
  registered = token;
  return token;
}

/** Signing out: this phone no longer gets the person's pushes. */
export function unregisterPush(): Promise<void> {
  const token = registered;
  registered = null;
  return token ? api.notifications.removeDevice(token).catch(() => undefined) : Promise.resolve();
}

/** The phone's screen for a notification's link (the web app's address). */
export function appRouteOf(link: unknown): Href {
  if (typeof link !== 'string') return '/notifications';
  if (link === '/subscription') return '/account/subscription';
  // rawasi:feature approvals
  if (/^\/approvals(\?|$)/.test(link)) return '/approvals';
  const approval = /^\/approvals\/([0-9a-f-]{36})$/.exec(link);
  if (approval) return { pathname: '/approvals/[id]', params: { id: approval[1]! } };
  // rawasi:end approvals
  // rawasi:feature payment-links
  const payment = /^\/payment-links\/([0-9a-f-]{36})$/.exec(link);
  if (payment) return { pathname: '/payment-links/[id]', params: { id: payment[1]! } };
  // rawasi:end payment-links
  const invoice = /^\/invoicing\/([0-9a-f-]{36})$/.exec(link);
  if (invoice) return { pathname: '/invoicing/[id]', params: { id: invoice[1]! } };
  return '/notifications';
}
