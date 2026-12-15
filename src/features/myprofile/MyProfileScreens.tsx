import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import { GradientView, KitText, ScreenBackground, TabBar, type TabKey } from '@/components/kit';
import { auth, RecentLoginRequired, useAuth } from '@/features/auth';
import { backend, type UserProfile, useProfile } from '@/features/data';
import {
  Hint,
  Label,
  LanguageEditor,
  MoreEditor,
  NameEditor,
  NationalityEditor,
  NationalityPreferenceEditor,
  photoSource,
  PhotosEditor,
  SettingsFrame,
  ShowMeEditor,
  InterestsEditor,
  ToggleChip,
} from '@/features/setup';
import { appearanceLabel, fonts, gradients, useKitScale, useTheme } from '@/theme';

import { CompleteProfileCard } from './CompleteProfileCard';
import { BoostCard, BoostRing, useMyBoost } from '@/features/foryou/Boost';
import { usePlanLabel } from '@/features/billing';
import { NameTick, VerifyCard } from '@/features/verify';
import { keepsTick } from '@/features/verify/rules';

import { RangeSlider } from './RangeSlider';

const chevronSvg =
  '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="m9 6 6 6-6 6" stroke="#B9B0C8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** Asks before something that can't be undone (native alert; the web preview's confirm). */
function confirm(title: string, message: string, action: string, onYes: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) onYes();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: action, style: 'destructive', onPress: onYes },
  ]);
}

/* ---------- My profile tab ---------- */

export function MyProfileScreen({ me, onTab }: { me: UserProfile; onTab: (tab: TabKey) => void }) {
  const { colors, appearance } = useTheme();
  const planLabel = usePlanLabel(me.uid);
  const s = useKitScale();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const boost = useMyBoost(me);

  const signOut = async () => {
    await auth.signOut();
    router.replace('/sign-in');
  };
  const deleteAccount = () =>
    confirm(
      'Delete account?',
      'Your profile, photos, matches and messages will be deleted. This cannot be undone.',
      'Delete',
      async () => {
        if (!user) return;
        setBusy(true);
        try {
          await backend.deleteAccountData?.(user.uid);
          await auth.deleteAccount();
          router.replace('/sign-in');
        } catch (e) {
          setBusy(false);
          const msg =
            e instanceof RecentLoginRequired
              ? e.message
              : 'Your account could not be deleted. Please try again.';
          if (Platform.OS === 'web') window.alert(msg);
          else Alert.alert('Delete account', msg);
        }
      },
    );

  const row = (label: string, onPress?: () => void, danger?: boolean, value?: string) => (
    <Pressable
      key={label}
      accessibilityRole="button"
      disabled={!onPress || busy}
      onPress={onPress}
      style={({ pressed }) => ({
        height: s(58),
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: s(18),
        borderBottomWidth: 1,
        borderColor: colors.border,
        backgroundColor: pressed ? `${colors.white}0D` : 'transparent',
        opacity: onPress ? 1 : 0.45,
      })}
    >
      <KitText
        style={{
          fontFamily: fonts.medium,
          fontSize: s(15),
          color: danger ? colors.pink : colors.white,
        }}
      >
        {label}
      </KitText>
      {danger ? null : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: s(6) }}>
          {value ? (
            <KitText style={{ fontFamily: fonts.regular, fontSize: s(14), color: colors.muted }}>
              {value}
            </KitText>
          ) : null}
          <SvgXml xml={chevronSvg.replace('#B9B0C8', colors.muted)} width={s(20)} height={s(20)} />
        </View>
      )}
    </Pressable>
  );

  const size = s(120);
  return (
    <ScreenBackground blobs={false}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + s(24),
          paddingBottom: s(73) + insets.bottom + s(24),
          paddingHorizontal: s(20),
        }}
      >
        <KitText
          accessibilityRole="header"
          style={{
            fontFamily: fonts.bold,
            fontSize: s(28),
            lineHeight: s(38),
            color: colors.white,
          }}
        >
          My profile
        </KitText>
        <View style={{ alignItems: 'center', marginTop: s(16) }}>
          {boost.msLeft > 0 ? (
            <BoostRing size={size} msLeft={boost.msLeft}>
              <Image
                source={me.photos[0] !== undefined ? photoSource(me.photos[0]) : undefined}
                accessibilityLabel="Your main photo"
                style={{
                  width: size,
                  height: size,
                  borderRadius: size / 2,
                  borderWidth: s(2),
                  borderColor: colors.night,
                  backgroundColor: colors.surface,
                }}
              />
            </BoostRing>
          ) : (
            <GradientView
              gradient={gradients.tagline}
              style={{ padding: s(2.5), borderRadius: size / 2 + s(3) }}
            >
              <Image
                source={me.photos[0] !== undefined ? photoSource(me.photos[0]) : undefined}
                accessibilityLabel="Your main photo"
                style={{
                  width: size,
                  height: size,
                  borderRadius: size / 2,
                  borderWidth: s(2),
                  borderColor: colors.night,
                  backgroundColor: colors.surface,
                }}
              />
            </GradientView>
          )}
          <View style={{ marginTop: s(12) }}>
            <NameTick verified={me.verified} size={s(22)} gap={s(8)}>
              <KitText
                style={{
                  fontFamily: fonts.bold,
                  fontSize: s(22),
                  lineHeight: s(30),
                  color: colors.white,
                }}
              >
                {`${me.name}, ${me.age}`}
              </KitText>
            </NameTick>
          </View>
          {me.location?.place ? (
            <KitText style={{ fontFamily: fonts.regular, fontSize: s(14), color: colors.muted }}>
              {me.location.place}
            </KitText>
          ) : null}
          <View style={{ flexDirection: 'row', gap: s(10), marginTop: s(16) }}>
            <ToggleChip label="Edit profile" on onPress={() => router.push('/my-profile/edit')} />
            <ToggleChip
              label="Preview"
              on={false}
              onPress={() => router.push('/my-profile/preview')}
            />
          </View>
        </View>
        {/* Boost: Professional only (other plans see it in the plan perks). */}
        {boost.allowed ? (
          <BoostCard allowed status={boost.status} msLeft={boost.msLeft} onStart={boost.start} />
        ) : null}
        <CompleteProfileCard me={me} />
        <VerifyCard me={me} />
        <View
          style={{
            marginTop: s(28),
            borderRadius: s(20),
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
            overflow: 'hidden',
          }}
        >
          {row(
            'Billing & Subscription',
            () => router.push('/my-profile/billing'),
            false,
            planLabel,
          )}
          {row('Match preferences', () => router.push('/my-profile/preferences'))}
          {row('Notifications', () => router.push('/my-profile/notifications'))}
          {row(
            'Appearance',
            () => router.push('/my-profile/appearance'),
            false,
            appearanceLabel(appearance),
          )}
          {row('Blocked people', () => router.push('/my-profile/blocked'))}
          {row('Terms & Conditions', () => router.push('/legal/terms'))}
          {row('Privacy Policy', () => router.push('/legal/privacy'))}
          {row('Sign out', signOut)}
          {row('Delete account', deleteAccount, true)}
        </View>
      </ScrollView>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
        <TabBar active="profile" onPress={onTab} />
      </View>
    </ScreenBackground>
  );
}

/* ---------- Match preferences ---------- */

export function MatchPreferencesScreen({ me }: { me: UserProfile }) {
  const router = useRouter();
  const { save } = useProfile();
  const [draft, setDraft] = useState(me);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const update = (patch: Partial<UserProfile>) => setDraft((d) => ({ ...d, ...patch }));

  const onSave = async () => {
    if (draft.nationalityPref.mode === 'only' && !draft.nationalityPref.nationalities.length) {
      setError('Pick at least one nationality, or choose Open to all.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await save(draft);
      router.back();
    } catch {
      setError('Your changes could not be saved. Please try again.');
      setBusy(false);
    }
  };

  return (
    <SettingsFrame
      title="Match preferences"
      button="Save"
      onButton={onSave}
      busy={busy}
      error={error}
    >
      <Label>Show me</Label>
      <ShowMeEditor value={draft.showMe} onChange={(showMe) => update({ showMe })} />
      <RangeSlider
        label="Age range"
        valueText={(l, h) => `${l} to ${h}`}
        min={18}
        max={70}
        low={draft.ageMin}
        high={draft.ageMax}
        onChange={(l, h) => update({ ageMin: l ?? 18, ageMax: h })}
      />
      <RangeSlider
        label="Distance"
        valueText={(_, h) => `Up to ${h} km`}
        min={1}
        max={200}
        high={draft.maxDistanceKm}
        onChange={(_, h) => update({ maxDistanceKm: h })}
      />
      <Label>{"Nationalities I'd like to meet"}</Label>
      <NationalityPreferenceEditor
        value={draft.nationalityPref}
        onChange={(nationalityPref) => update({ nationalityPref })}
      />
      <Label>Languages</Label>
      <LanguageEditor value={draft.languages} onChange={(languages) => update({ languages })} />
    </SettingsFrame>
  );
}

/* ---------- Edit profile ---------- */

const HEIGHT = /^height (\d+) cm$/;

export function EditProfileScreen({ me }: { me: UserProfile }) {
  const router = useRouter();
  const { save } = useProfile();
  const [draft, setDraft] = useState(() => ({
    ...me,
    heightCm: me.aboutMe.find((t) => HEIGHT.test(t))?.match(HEIGHT)?.[1] ?? '',
    aboutMe: me.aboutMe.filter((t) => !HEIGHT.test(t)),
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const update = (patch: Partial<typeof draft>) => setDraft((d) => ({ ...d, ...patch }));

  const onSave = async () => {
    // Only the name is required; photos and the rest are optional (explore-first onboarding).
    const problem = !draft.name.trim() ? 'Enter your first name.' : null;
    if (problem) {
      setError(problem);
      return;
    }
    const { heightCm, ...rest } = draft;
    const height = Number(heightCm);
    setBusy(true);
    setError(null);
    try {
      await save({
        ...rest,
        name: rest.name.trim(),
        verified: keepsTick(me, rest.name),
        bio: rest.bio.trim(),
        bioTags: rest.interests.slice(0, 3),
        aboutMe: [
          ...(height >= 100 && height <= 250 ? [`height ${Math.round(height)} cm`] : []),
          ...rest.aboutMe,
        ],
      });
      router.back();
    } catch {
      setError('Your changes could not be saved. Please try again.');
      setBusy(false);
    }
  };

  return (
    <SettingsFrame title="Edit profile" button="Save" onButton={onSave} busy={busy} error={error}>
      <Label>Photos</Label>
      <PhotosEditor
        value={draft.photos}
        onChange={(photos) => update({ photos })}
        upload={(uri) => backend.uploadPhoto(me.uid, uri)}
      />
      <Label>First name</Label>
      <NameEditor value={draft.name} onChange={(name) => update({ name })} />
      {me.verified ? <Hint>Changing your first name removes your ✓.</Hint> : null}
      <View style={{ height: 24 }} />
      <MoreEditor
        bio={draft.bio}
        heightCm={draft.heightCm}
        aboutMe={draft.aboutMe}
        lookingFor={draft.lookingFor}
        onChange={update}
      />
      <Label>My Interest</Label>
      <InterestsEditor value={draft.interests} onChange={(interests) => update({ interests })} />
      <Label>Your nationality</Label>
      <NationalityEditor
        value={draft.nationalities}
        onChange={(nationalities) => update({ nationalities })}
      />
    </SettingsFrame>
  );
}
