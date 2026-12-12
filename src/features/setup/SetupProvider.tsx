import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { useAuth } from '@/features/auth';

import { EMPTY_DRAFT, type SetupDraft, type StepKey } from './draft';
import { clearDraft, loadDraft, storeDraft } from './draftStore';

type SetupState = {
  draft: SetupDraft;
  savedStep?: StepKey;
  loaded: boolean;
  update: (patch: Partial<SetupDraft>) => void;
  /** Remembers the step reached, so setup reopens there. */
  reached: (step: StepKey) => void;
  clear: () => Promise<void>;
};

const SetupContext = createContext<SetupState | null>(null);

/** Holds the setup answers for the signed-in person and saves them after every change. */
export function SetupProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const uid = user?.uid;
  const [state, setState] = useState<{ uid?: string; draft: SetupDraft; step?: StepKey }>({
    draft: EMPTY_DRAFT,
  });

  useEffect(() => {
    if (!uid) return;
    let live = true;
    loadDraft(uid).then((d) => live && setState({ uid, draft: d.draft, step: d.step }));
    return () => {
      live = false;
    };
  }, [uid]);

  // Saved after every change, so setup reopens where it was left.
  useEffect(() => {
    if (state.uid) storeDraft(state.uid, state.draft, state.step);
  }, [state]);

  const update = useCallback((patch: Partial<SetupDraft>) => {
    setState((prev) => ({ ...prev, draft: { ...prev.draft, ...patch } }));
  }, []);
  const reached = useCallback((step: StepKey) => {
    setState((prev) => (prev.step === step ? prev : { ...prev, step }));
  }, []);
  const clear = useCallback(async () => {
    if (uid) await clearDraft(uid);
  }, [uid]);

  const value = useMemo<SetupState>(
    () => ({
      draft: state.draft,
      savedStep: state.step,
      loaded: !!uid && state.uid === uid,
      update,
      reached,
      clear,
    }),
    [state, uid, update, reached, clear],
  );
  return <SetupContext.Provider value={value}>{children}</SetupContext.Provider>;
}

export function useSetup() {
  const ctx = useContext(SetupContext);
  if (!ctx) throw new Error('useSetup must be used inside SetupProvider');
  return ctx;
}
