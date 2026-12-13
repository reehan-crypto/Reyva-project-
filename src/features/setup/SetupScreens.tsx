import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ScreenBackground } from '@/components/kit';
import { auth, useAuth } from '@/features/auth';
import { useProfile } from '@/features/data';
import { useKitScale } from '@/theme';

import { basicsProblem, birthdayProblem, toProfile } from './draft';
import { BirthdayEditor, GenderChips, NameEditor, ShowMeEditor } from './editors';
import { getCoarseLocation } from './location';
import { Label, SetupFrame } from './parts';
import { useSetup } from './SetupProvider';

/**
 * "The basics": the only setup screen (explore-first onboarding, Reehan 2026-12-13). Name,
 * birthday (18+), I am and Show me, then Home. Photos and the rest come later from My profile;
 * the first Like asks for a photo.
 */
export function BasicsScreen() {
  const s = useKitScale();
  const router = useRouter();
  const { user } = useAuth();
  const { profile, loading, save } = useProfile();
  const { draft, loaded, update, clear } = useSetup();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) return <Redirect href="/sign-in" />;
  if (loading || !loaded) return <ScreenBackground />;
  if (profile?.setupComplete) return <Redirect href="/home" />;

  const back = async () => {
    // Leaving setup signs out; the answers so far are kept.
    await auth.signOut();
    router.replace('/sign-in');
  };
  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      // The phone asks for location here, so distance works from the first card.
      const location = await getCoarseLocation().catch(() => null);
      const { profile: done, birthday } = toProfile(user.uid, { ...draft, location });
      await save(done, birthday);
      await clear();
      router.replace('/home');
    } catch {
      setError('Something went wrong. Please try again.');
      setBusy(false);
    }
  };

  return (
    <SetupFrame
      title="The basics"
      subtitle="Four quick answers, then you can look around."
      button="Start exploring"
      onBack={back}
      onNext={start}
      disabled={basicsProblem(draft) !== null}
      busy={busy}
      error={error ?? birthdayProblem(draft)}
      scroll
    >
      <NameEditor value={draft.name} onChange={(name) => update({ name })} />
      <View style={{ height: s(20) }} />
      <BirthdayEditor value={draft.birthday} onChange={(birthday) => update({ birthday })} />
      <Label top={20}>I am a</Label>
      <GenderChips value={draft.gender} onChange={(gender) => update({ gender })} />
      <Label top={20}>Show me</Label>
      <ShowMeEditor value={draft.showMe} onChange={(showMe) => update({ showMe })} />
    </SetupFrame>
  );
}
