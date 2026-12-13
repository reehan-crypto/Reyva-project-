import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { useAuth } from '@/features/auth';

import { EMPTY_DRAFT, type SetupDraft } from './draft';
import { clearDraft, loadDraft, storeDraft } from './draftStore';

type SetupState = {
  draft: SetupDraft;
  loaded: boolean;
  update: (patch: Partial<SetupDraft>) => void;
  clear: () => Promise<void>;
};

const SetupContext = createContext<SetupState | null>(null);

/** Holds the setup answers for the signed-in person and saves them after every change. */
export function SetupProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const uid = user?.uid;
  const [state, setState] = useState<{ uid?: string; draft: SetupDraft }>({ draft: EMPTY_DRAFT });

  useEffect(() => {
    if (!uid) return;
    let live = true;
    loadDraft(uid).then((draft) => live && setState({ uid, draft }));
    return () => {
      live = false;
    };
  }, [uid]);

  // Saved after every change, so setup reopens with the answers so far.
  useEffect(() => {
    if (state.uid) storeDraft(state.uid, state.draft);
  }, [state]);

  const update = useCallback((patch: Partial<SetupDraft>) => {
    setState((prev) => ({ ...prev, draft: { ...prev.draft, ...patch } }));
  }, []);
  const clear = useCallback(async () => {
    if (uid) await clearDraft(uid);
  }, [uid]);

  const value = useMemo<SetupState>(
    () => ({ draft: state.draft, loaded: !!uid && state.uid === uid, update, clear }),
    [state, uid, update, clear],
  );
  return <SetupContext.Provider value={value}>{children}</SetupContext.Provider>;
}

export function useSetup() {
  const ctx = useContext(SetupContext);
  if (!ctx) throw new Error('useSetup must be used inside SetupProvider');
  return ctx;
}
