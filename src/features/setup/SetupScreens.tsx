import { Redirect, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { GradientView, ScreenBackground } from '@/components/kit';
import { auth, useAuth } from '@/features/auth';
import { backend, useProfile } from '@/features/data';
import { gradients, useKitScale } from '@/theme';

import { resumeStep, STEPS, stepProblem, type StepKey, toProfile } from './draft';
import {
  AboutYouEditor,
  BirthdayEditor,
  InterestsEditor,
  LanguageEditor,
  MoreEditor,
  NameEditor,
  NationalityEditor,
  NationalityPreferenceEditor,
  PhotosEditor,
} from './editors';
import { getCoarseLocation } from './location';
import { SetupFrame } from './parts';
import { useSetup } from './SetupProvider';

const TEXT: Record<StepKey, { title: string; subtitle?: string }> = {
  name: { title: "What's your first name?", subtitle: 'This is how it appears on your profile.' },
  birthday: {
    title: "When's your birthday?",
    subtitle: 'You must be 18 or older to use Reyva. Only your age is shown on your profile.',
  },
  about: { title: 'About you', subtitle: "Choose what fits you, and who you'd like to see." },
  nationality: {
    title: 'Your nationality',
    subtitle: 'Shown on your profile. Pick more than one if it fits you.',
  },
  languages: {
    title: 'Languages',
    subtitle: 'Which languages would you like to chat in? We show you people who share them first.',
  },
  photos: {
    title: 'Add your photos',
    subtitle: 'Add at least 2 photos. Your first photo is the one people see first.',
  },
  interests: { title: 'My Interest', subtitle: 'Pick up to 5. They help us find people like you.' },
  more: { title: 'A bit more about you', subtitle: 'All optional. You can change these later.' },
  meet: {
    title: 'Who would you like to meet?',
    subtitle:
      "Choose the nationalities you'd like to be matched with. We mix them so you see a variety. You can change this later.",
  },
  location: {
    title: 'Find people near you',
    subtitle:
      'Reyva uses your location to show people nearby. Others only see how far away you are, never where you are.',
  },
};

const pinSvg =
  '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 22C12 22 4.5 15.5 4.5 9.5C4.5 5.36 7.86 2 12 2C16.14 2 19.5 5.36 19.5 9.5C19.5 15.5 12 22 12 22Z" stroke="#F7F4FF" stroke-width="1.6"/><circle cx="12" cy="9.5" r="2.8" stroke="#F7F4FF" stroke-width="1.6"/></svg>';

/** Sends people to the step they should be on (used by /setup and by Home's gate). */
export function SetupResume() {
  const { draft, savedStep, loaded } = useSetup();
  if (!loaded) return <ScreenBackground />;
  return (
    <Redirect
      href={{ pathname: '/setup/[step]', params: { step: resumeStep(draft, savedStep) } }}
    />
  );
}

/** One step of the mandatory profile setup (Reehan, 2026-12-12: no matching until it's done). */
export function SetupStepScreen({ step }: { step: StepKey }) {
  const s = useKitScale();
  const router = useRouter();
  const { user } = useAuth();
  const { profile, loading, save } = useProfile();
  const { draft, savedStep, loaded, update, reached, clear } = useSetup();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const index = STEPS.indexOf(step);

  useEffect(() => {
    if (loaded) reached(step);
  }, [loaded, step, reached]);

  if (!user) return <Redirect href="/sign-in" />;
  if (loading || !loaded) return <ScreenBackground />;
  if (profile?.setupComplete) return <Redirect href="/home" />;
  // No skipping ahead past a required step (for example through a link).
  const earlier = STEPS.slice(0, index).find((k) => stepProblem(k, draft) !== null);
  if (earlier) {
    return (
      <Redirect
        href={{ pathname: '/setup/[step]', params: { step: resumeStep(draft, savedStep) } }}
      />
    );
  }

  const problem = stepProblem(step, draft);
  const go = (to: StepKey) => router.push({ pathname: '/setup/[step]', params: { step: to } });
  const back = async () => {
    if (index === 0) {
      // Leaving setup from the first step signs out; the answers so far are kept.
      await auth.signOut();
      router.replace('/sign-in');
    } else if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/setup/[step]', params: { step: STEPS[index - 1] } });
  };
  const finish = async (withLocation: boolean) => {
    setBusy(true);
    setError(null);
    try {
      const location = withLocation ? await getCoarseLocation() : null;
      const { profile: done, birthday } = toProfile(user.uid, { ...draft, location });
      await save(done, birthday);
      await clear();
      router.replace('/home');
    } catch {
      setError('Something went wrong. Please try again.');
      setBusy(false);
    }
  };

  const frame = {
    step,
    ...TEXT[step],
    onBack: back,
    onNext: () => go(STEPS[index + 1]),
    disabled: problem !== null,
    error,
  };

  switch (step) {
    case 'name':
      return (
        <SetupFrame {...frame}>
          <NameEditor value={draft.name} onChange={(name) => update({ name })} />
        </SetupFrame>
      );
    case 'birthday':
      return (
        <SetupFrame {...frame} error={draft.birthday.year.length === 4 ? problem : null}>
          <BirthdayEditor value={draft.birthday} onChange={(birthday) => update({ birthday })} />
        </SetupFrame>
      );
    case 'about':
      return (
        <SetupFrame {...frame} scroll>
          <AboutYouEditor
            gender={draft.gender}
            showMe={draft.showMe}
            onGender={(gender) => update({ gender })}
            onShowMe={(showMe) => update({ showMe })}
          />
        </SetupFrame>
      );
    case 'nationality':
      return (
        <SetupFrame {...frame} scroll>
          <NationalityEditor
            value={draft.nationalities}
            onChange={(nationalities) => update({ nationalities })}
          />
        </SetupFrame>
      );
    case 'languages':
      return (
        <SetupFrame {...frame} scroll>
          <LanguageEditor value={draft.languages} onChange={(languages) => update({ languages })} />
        </SetupFrame>
      );
    case 'photos':
      return (
        <SetupFrame {...frame} scroll>
          <PhotosEditor
            value={draft.photos}
            onChange={(photos) => update({ photos })}
            upload={(uri) => backend.uploadPhoto(user.uid, uri)}
          />
        </SetupFrame>
      );
    case 'interests':
      return (
        <SetupFrame {...frame} scroll>
          <InterestsEditor
            value={draft.interests}
            onChange={(interests) => update({ interests })}
          />
        </SetupFrame>
      );
    case 'more':
      return (
        <SetupFrame {...frame} scroll>
          <MoreEditor
            bio={draft.bio}
            heightCm={draft.heightCm}
            aboutMe={draft.aboutMe}
            lookingFor={draft.lookingFor}
            onChange={update}
          />
        </SetupFrame>
      );
    case 'meet':
      return (
        <SetupFrame {...frame} scroll>
          <NationalityPreferenceEditor
            value={draft.nationalityPref}
            onChange={(nationalityPref) => update({ nationalityPref })}
          />
        </SetupFrame>
      );
    case 'location':
      return (
        <SetupFrame
          {...frame}
          button="Allow location"
          onNext={() => finish(true)}
          secondary="Not now"
          onSecondary={() => finish(false)}
          busy={busy}
        >
          <View style={{ alignItems: 'center', marginTop: s(40) }}>
            <GradientView
              gradient={gradients.bioCard}
              style={{
                width: s(150),
                height: s(150),
                borderRadius: s(75),
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <View>
                <SvgXml xml={pinSvg} width={s(64)} height={s(64)} />
              </View>
            </GradientView>
          </View>
        </SetupFrame>
      );
  }
}
