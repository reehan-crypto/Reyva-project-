import { auth } from '@/features/auth';

import type { Backend } from './backend';
import { demoBackend } from './demoBackend';

// Same switch as sign-in: Firebase when the app was built with the Firebase config.
export const backend: Backend =
  auth.mode === 'firebase'
    ? // eslint-disable-next-line @typescript-eslint/no-require-imports
      require('./firebaseBackend').firebaseBackend
    : demoBackend;

export type { Backend, ReportReason } from './backend';
export * from './languages';
export * from './matching';
export * from './nationalities';
export * from './picks';
export * from './quickMeet';
export * from './types';
export { ProfileProvider, useProfile } from './ProfileProvider';
