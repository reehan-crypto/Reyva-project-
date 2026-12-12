import {
  deleteUser,
  FacebookAuthProvider,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPhoneNumber,
  signOut,
  type User,
} from '@react-native-firebase/auth';
import { GoogleSignin, isSuccessResponse } from '@react-native-google-signin/google-signin';
import { AccessToken, LoginManager } from 'react-native-fbsdk-next';

import { type AuthService, type AuthUser, RecentLoginRequired, SignInCancelled } from './types';
import { connectEmulatorsIfSet } from '../data/emulator';

connectEmulatorsIfSet();

GoogleSignin.configure({ webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID });

function toUser(u: User | null): AuthUser | null {
  if (!u) return null;
  const pid = u.providerData[0]?.providerId ?? '';
  const provider = pid.includes('facebook')
    ? 'facebook'
    : pid.includes('google')
      ? 'google'
      : 'phone';
  return { uid: u.uid, provider, displayName: u.displayName, phoneNumber: u.phoneNumber };
}

/** Firebase Auth with native Google, Facebook and phone (SMS) sign-in. */
export const firebaseAuth: AuthService = {
  mode: 'firebase',
  onUserChanged(cb) {
    return onAuthStateChanged(getAuth(), (u) => cb(toUser(u)));
  },
  async signInWithGoogle() {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const res = await GoogleSignin.signIn();
    if (!isSuccessResponse(res) || !res.data.idToken) throw new SignInCancelled();
    const cred = GoogleAuthProvider.credential(res.data.idToken);
    return toUser((await signInWithCredential(getAuth(), cred)).user);
  },
  async signInWithFacebook() {
    const result = await LoginManager.logInWithPermissions(['public_profile', 'email']);
    if (result.isCancelled) throw new SignInCancelled();
    const token = await AccessToken.getCurrentAccessToken();
    if (!token) throw new Error('Facebook did not return a sign-in token.');
    const cred = FacebookAuthProvider.credential(token.accessToken);
    return toUser((await signInWithCredential(getAuth(), cred)).user);
  },
  async sendPhoneCode(phoneNumber) {
    const confirmation = await signInWithPhoneNumber(getAuth(), phoneNumber);
    return {
      async confirm(code) {
        const cred = await confirmation.confirm(code);
        const user = toUser(cred?.user ?? null);
        if (!user) throw new Error('That code is not right. Please try again.');
        return user;
      },
    };
  },
  async signOut() {
    await GoogleSignin.signOut().catch(() => undefined);
    LoginManager.logOut();
    await signOut(getAuth());
  },
  async deleteAccount() {
    const user = getAuth().currentUser;
    if (!user) return;
    try {
      await deleteUser(user);
    } catch (e) {
      if ((e as { code?: string }).code === 'auth/requires-recent-login')
        throw new RecentLoginRequired();
      throw e;
    }
    await GoogleSignin.signOut().catch(() => undefined);
    LoginManager.logOut();
  },
};
