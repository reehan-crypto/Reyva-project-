import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import type { AuthService, AuthUser } from './types';

const KEY = 'reyva.demoUser';
// The web preview starts signed out on every load, so the sign-in screens can always be
// reviewed; demo builds on a phone remember the session like the real app.
const PERSIST = Platform.OS !== 'web';
/** Code that verifies any number in demo mode. */
export const DEMO_CODE = '123456';

let current: AuthUser | null = null;
const listeners = new Set<(u: AuthUser | null) => void>();
const loaded = (PERSIST ? AsyncStorage.getItem(KEY) : AsyncStorage.removeItem(KEY).then(() => null))
  .then((raw) => {
    current = raw ? (JSON.parse(raw) as AuthUser) : null;
  })
  .catch(() => undefined);

async function setUser(user: AuthUser | null) {
  current = user;
  if (user && PERSIST) await AsyncStorage.setItem(KEY, JSON.stringify(user));
  else await AsyncStorage.removeItem(KEY);
  listeners.forEach((l) => l(user));
  return user;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Stand-in sign-in used until the Firebase, Google and Facebook accounts are connected. */
export const demoAuth: AuthService = {
  mode: 'demo',
  onUserChanged(cb) {
    listeners.add(cb);
    loaded.then(() => listeners.has(cb) && cb(current));
    return () => listeners.delete(cb);
  },
  async signInWithGoogle() {
    await wait(500);
    return setUser({ uid: 'demo-google', provider: 'google', displayName: 'Demo user' });
  },
  async signInWithFacebook() {
    await wait(500);
    return setUser({ uid: 'demo-facebook', provider: 'facebook', displayName: 'Demo user' });
  },
  async sendPhoneCode(phoneNumber) {
    await wait(500);
    return {
      async confirm(code) {
        await wait(400);
        if (code !== DEMO_CODE) throw new Error('That code is not right. Please try again.');
        const user = await setUser({ uid: 'demo-phone', provider: 'phone', phoneNumber });
        return user as AuthUser;
      },
    };
  },
  async signOut() {
    await setUser(null);
  },
  async deleteAccount() {
    await setUser(null);
  },
};
