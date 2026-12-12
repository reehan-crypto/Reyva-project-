import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';

import type { PushStatus } from './types';

// While the app is open, a new match or message still shows as a banner.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

let channelReady: Promise<unknown> | null = null;
/** Android needs a channel before it shows the permission prompt. */
const channel = () =>
  (channelReady ??=
    Platform.OS === 'android'
      ? Notifications.setNotificationChannelAsync('default', {
          name: 'Matches and messages',
          // eslint-disable-next-line import/namespace -- re-exported enum the lint rule can't follow
          importance: Notifications.AndroidImportance.HIGH,
          lightColor: '#FF2B9D',
        })
      : Promise.resolve());

const toStatus = (s: Notifications.PermissionStatus): PushStatus =>
  s === 'granted' ? 'granted' : s === 'denied' ? 'denied' : 'undetermined';

export const push = {
  available: true,
  async status(): Promise<PushStatus> {
    return toStatus((await Notifications.getPermissionsAsync()).status);
  },
  async request(): Promise<PushStatus> {
    await channel();
    return toStatus((await Notifications.requestPermissionsAsync()).status);
  },
  /**
   * The Expo push token. Needs a real phone and the EAS project id (set when the app is linked
   * to Reehan's Expo account); without them it returns null and nothing is sent.
   */
  async token(): Promise<string | null> {
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!Device.isDevice || !projectId) return null;
    await channel();
    if ((await Notifications.getPermissionsAsync()).status !== 'granted') return null;
    return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  },
  openSettings() {
    Linking.openSettings().catch(() => undefined);
  },
  onOpen(open: (url: string) => void): () => void {
    const handle = (r: Notifications.NotificationResponse | null) => {
      const url = r?.notification.request.content.data?.url;
      if (typeof url !== 'string') return;
      // Cleared so a re-mount doesn't open the same screen again.
      Notifications.clearLastNotificationResponse();
      open(url);
    };
    // A tap that opened the app from closed, then taps while it runs.
    handle(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(handle);
    return () => sub.remove();
  },
};
