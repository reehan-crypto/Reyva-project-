import { connectAuthEmulator, getAuth } from '@react-native-firebase/auth';
import { connectFirestoreEmulator, getFirestore } from '@react-native-firebase/firestore';
import { connectFunctionsEmulator, getFunctions } from '@react-native-firebase/functions';
import { connectStorageEmulator, getStorage } from '@react-native-firebase/storage';

let connected = false;

/**
 * Points the app at the Firebase Emulator Suite when EXPO_PUBLIC_FIREBASE_EMULATOR_HOST is set
 * (for example 10.0.2.2 for the Android emulator, or the computer's LAN address for a phone).
 * Ports match firebase.json.
 */
export function connectEmulatorsIfSet() {
  const host = process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST;
  if (!host || connected) return;
  connected = true;
  connectAuthEmulator(getAuth(), `http://${host}:9099`);
  connectFirestoreEmulator(getFirestore(), host, 8080);
  connectStorageEmulator(getStorage(), host, 9199);
  connectFunctionsEmulator(getFunctions(), host, 5001);
}
