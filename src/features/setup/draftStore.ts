import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { EMPTY_DRAFT, type SetupDraft, type StepKey } from './draft';

// The web preview starts fresh on each load; phones keep the draft until setup is finished.
const PERSIST = Platform.OS !== 'web';
const memory = new Map<string, { draft: SetupDraft; step?: StepKey }>();
const key = (uid: string) => `reyva.setupDraft.${uid}`;

export async function loadDraft(uid: string): Promise<{ draft: SetupDraft; step?: StepKey }> {
  if (!PERSIST) return memory.get(uid) ?? { draft: EMPTY_DRAFT };
  const raw = await AsyncStorage.getItem(key(uid)).catch(() => null);
  if (!raw) return { draft: EMPTY_DRAFT };
  try {
    const parsed = JSON.parse(raw) as { draft: SetupDraft; step?: StepKey };
    return { draft: { ...EMPTY_DRAFT, ...parsed.draft }, step: parsed.step };
  } catch {
    return { draft: EMPTY_DRAFT };
  }
}

export async function storeDraft(uid: string, draft: SetupDraft, step?: StepKey) {
  if (!PERSIST) {
    memory.set(uid, { draft, step });
    return;
  }
  await AsyncStorage.setItem(key(uid), JSON.stringify({ draft, step })).catch(() => undefined);
}

export async function clearDraft(uid: string) {
  memory.delete(uid);
  if (PERSIST) await AsyncStorage.removeItem(key(uid)).catch(() => undefined);
}
