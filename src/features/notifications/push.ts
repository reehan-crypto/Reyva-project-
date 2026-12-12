// Web preview: no real notifications. The switch is simulated so the screen can be tried.
import type { PushStatus } from './types';

let status: PushStatus = 'undetermined';

export const push = {
  available: false,
  async status(): Promise<PushStatus> {
    return status;
  },
  async request(): Promise<PushStatus> {
    status = 'granted';
    return status;
  },
  /** The device's push token, or null when notifications are off or not set up. */
  async token(): Promise<string | null> {
    return null;
  },
  openSettings() {},
  /** Calls `open` with the screen a tapped notification points to. */
  onOpen(_open: (url: string) => void): () => void {
    return () => {};
  },
};
