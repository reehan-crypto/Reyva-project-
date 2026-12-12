import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { demoAuth } from './demoService';
import type { AuthService } from './types';

const useFirebase = Constants.expoConfig?.extra?.authMode === 'firebase' && Platform.OS !== 'web';

// The native SDKs are only loaded when the app was built with the Firebase config.
export const auth: AuthService = useFirebase
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('./firebaseService').firebaseAuth
  : demoAuth;
