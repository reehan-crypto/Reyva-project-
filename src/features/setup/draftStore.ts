import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { EMPTY_DRAFT, type SetupDraft } from './draft';

// The web preview starts fresh on each load; phones keep the draft until setup is finished.
const PERSIST = Platform.OS !== 'web';
const memory = new Map<string, SetupDraft>();
const key = (uid: string) => `reyva.setupDraft.${uid}`;

export async function loadDraft(uid: string): Promise<SetupDraft> {
  if (!PERSIST) return memory.get(uid) ?? EMPTY_DRAFT;
  const raw = await AsyncStorage.getItem(key(uid)).catch(() => null);
  if (!raw) return EMPTY_DRAFT;
  try {
    // Drafts saved by the older step-by-step setup kept the answers under `draft`.
    const parsed = JSON.parse(raw) as SetupDraft | { draft: SetupDraft };
    return { ...EMPTY_DRAFT, ...('draft' in parsed ? parsed.draft : parsed) };
  } catch {
    return EMPTY_DRAFT;
  }
}

export async function storeDraft(uid: string, draft: SetupDraft) {
  if (!PERSIST) {
    memory.set(uid, draft);
    return;
  }
  await AsyncStorage.setItem(key(uid), JSON.stringify(draft)).catch(() => undefined);
}

export async function clearDraft(uid: string) {
  memory.delete(uid);
  if (PERSIST) await AsyncStorage.removeItem(key(uid)).catch(() => undefined);
}
