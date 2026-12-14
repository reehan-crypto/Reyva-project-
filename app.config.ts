/// <reference types="node" />
import fs from 'node:fs';
import path from 'node:path';

import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Sign-in setup. The native Firebase, Google and Facebook SDKs are only added once their
 * keys exist, so the app still builds (in demo sign-in mode) before the accounts are set up.
 *
 * - firebase/google-services.json and firebase/GoogleService-Info.plist from the Firebase
 *   console (Project settings → Your apps).
 * - GOOGLE_IOS_URL_SCHEME: REVERSED_CLIENT_ID from GoogleService-Info.plist.
 * - FACEBOOK_APP_ID and FACEBOOK_CLIENT_TOKEN from the Meta developer app.
 */
const androidFile = path.join(__dirname, 'firebase/google-services.json');
const iosFile = path.join(__dirname, 'firebase/GoogleService-Info.plist');
const firebaseReady = fs.existsSync(androidFile) && fs.existsSync(iosFile);
const googleScheme = process.env.GOOGLE_IOS_URL_SCHEME;
const fbAppId = process.env.FACEBOOK_APP_ID;
const fbToken = process.env.FACEBOOK_CLIENT_TOKEN;
/** From `eas init` (Expo account). Needed for builds and for push notification tokens. */
const easProjectId = process.env.EAS_PROJECT_ID;

export default ({ config }: ConfigContext): ExpoConfig => {
  const plugins = [...(config.plugins ?? [])].filter((p) => p !== 'expo-build-properties');
  const extra = {
    ...config.extra,
    authMode: 'demo' as 'demo' | 'firebase',
    ...(easProjectId ? { eas: { projectId: easProjectId } } : {}),
  };

  if (firebaseReady) {
    plugins.push('@react-native-firebase/app', '@react-native-firebase/auth', [
      'expo-build-properties',
      { ios: { useFrameworks: 'static', forceStaticLinking: ['RNFBApp', 'RNFBAuth', 'RNFBFirestore', 'RNFBStorage', 'RNFBFunctions'] } },
    ]);
    // App Store / Google Play subscriptions (billing, milestone 14).
    plugins.push('expo-iap');
    if (googleScheme) {
      plugins.push(['@react-native-google-signin/google-signin', { iosUrlScheme: googleScheme }]);
    }
    if (fbAppId && fbToken) {
      plugins.push([
        'react-native-fbsdk-next',
        {
          appID: fbAppId,
          clientToken: fbToken,
          displayName: 'Reyva',
          scheme: `fb${fbAppId}`,
          advertiserIDCollectionEnabled: false,
          autoLogAppEventsEnabled: false,
          isAutoInitEnabled: true,
        },
      ]);
    }
    extra.authMode = 'firebase';
  }

  return {
    ...config,
    name: config.name ?? 'Reyva',
    slug: config.slug ?? 'reyva',
    ios: {
      ...config.ios,
      // Reyva only uses standard HTTPS, so App Store Connect needn't ask about encryption.
      infoPlist: { ...config.ios?.infoPlist, ITSAppUsesNonExemptEncryption: false },
      ...(firebaseReady ? { googleServicesFile: './firebase/GoogleService-Info.plist' } : {}),
    },
    android: {
      ...config.android,
      ...(firebaseReady ? { googleServicesFile: './firebase/google-services.json' } : {}),
    },
    plugins,
    extra,
  };
};
