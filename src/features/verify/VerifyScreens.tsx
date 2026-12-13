import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { GradientView, KitText } from '@/components/kit';
import {
  backend,
  type IdType,
  type UserProfile,
  useProfile,
  type Verification,
} from '@/features/data';
import { Hint, Label, SetupFrame, ToggleChip } from '@/features/setup';
import { DARK, fonts, gradients, useColors, useKitScale } from '@/theme';

import { canSubmit, cardState, ID_TYPES, needsBack, REASON_TEXT } from './rules';

const shieldSvg =
  '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 3 5 6v5.5c0 4.3 3 8 7 9.5 4-1.5 7-5.2 7-9.5V6l-7-3Z" stroke="#F7F4FF" stroke-width="1.8" stroke-linejoin="round"/><path d="m8.8 12.2 2.3 2.3 4.3-4.6" stroke="#F7F4FF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const clockSvg =
  '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="8.5" stroke="#F7F4FF" stroke-width="1.8"/><path d="M12 7.5V12l3 2" stroke="#F7F4FF" stroke-width="1.8" stroke-linecap="round"/></svg>';
const alertSvg =
  '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="8.5" stroke="#F7F4FF" stroke-width="1.8"/><path d="M12 7.5v5.5M12 16.2v.3" stroke="#F7F4FF" stroke-width="2" stroke-linecap="round"/></svg>';
const chevronSvg =
  '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="m9 6 6 6-6 6" stroke="#B9B0C8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const plusSvg =
  '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 5v14M5 12h14" stroke="#F7F4FF" stroke-width="2.4" stroke-linecap="round"/></svg>';

/** The person's verification request, live. */
export function useVerification(uid: string) {
  const [v, setV] = useState<Verification | null>(null);
  useEffect(() => backend.onVerification(uid, setV), [uid]);
  return v;
}

function StatusCard({
  icon,
  title,
  text,
  action,
  accent = DARK.violet, // brand colour, the same in both themes
  onPress,
}: {
  icon: string;
  title: string;
  text: string;
  action?: string;
  accent?: string;
  onPress?: () => void;
}) {
  const colors = useColors();
  const s = useKitScale();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${title}. ${text}${action ? ` ${action}` : ''}`}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => ({
        marginTop: s(16),
        padding: s(16),
        borderRadius: s(20),
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: accent,
        flexDirection: 'row',
        alignItems: 'center',
        gap: s(14),
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <GradientView
        gradient={gradients.tagline}
        style={{
          width: s(46),
          height: s(46),
          borderRadius: s(23),
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View>
          <SvgXml xml={icon} width={s(24)} height={s(24)} />
        </View>
      </GradientView>
      <View style={{ flex: 1 }}>
        <KitText style={{ fontFamily: fonts.semiBold, fontSize: s(16), color: colors.white }}>
          {title}
        </KitText>
        <KitText
          style={{
            marginTop: s(2),
            fontFamily: fonts.regular,
            fontSize: s(13),
            lineHeight: s(19),
            color: colors.muted,
          }}
        >
          {text}
        </KitText>
        {action ? (
          <KitText
            style={{
              marginTop: s(6),
              fontFamily: fonts.semiBold,
              fontSize: s(13),
              color: colors.pink,
            }}
          >
            {action}
          </KitText>
        ) : null}
      </View>
      {onPress ? (
        <SvgXml xml={chevronSvg.replace('#B9B0C8', colors.muted)} width={s(20)} height={s(20)} />
      ) : null}
    </Pressable>
  );
}

/** My profile: invite to verify, "in review", or why it wasn't approved (approved mockups). */
export function VerifyCard({ me }: { me: UserProfile }) {
  const colors = useColors();
  const router = useRouter();
  const { refresh } = useProfile();
  const v = useVerification(me.uid);
  const approved = v?.status === 'approved';

  // Approved while the app is open: load the profile again to show the tick.
  useEffect(() => {
    if (approved && !me.verified) refresh().catch(() => undefined);
  }, [approved, me.verified, refresh]);

  switch (cardState(me, v)) {
    case 'hidden':
      return null;
    case 'pending':
      return (
        <StatusCard
          icon={clockSvg}
          title="Verification in review"
          text="Thanks! Our team is checking your ID. We'll let you know, usually within 24 hours."
        />
      );
    case 'rejected':
      return (
        <StatusCard
          icon={alertSvg}
          title="We couldn't verify your ID"
          text={`${REASON_TEXT[v?.reason ?? 'other']} Your ID has been deleted.`}
          action="Try again"
          accent={colors.pink}
          onPress={() => router.push('/verify/upload')}
        />
      );
    case 'expired':
      return (
        <StatusCard
          icon={alertSvg}
          title="Verify your profile"
          text="We couldn't review your last request in time, so your ID was deleted."
          action="Try again"
          onPress={() => router.push('/verify/upload')}
        />
      );
    default:
      return (
        <StatusCard
          icon={shieldSvg}
          title="Verify your profile"
          text="Get a ✓ next to your name. Verified profiles are trusted more and stand out."
          onPress={() => router.push('/verify')}
        />
      );
  }
}

const STEPS: [string, string][] = [
  ['Upload your ID', 'Passport, national ID card or driving licence.'],
  ['Our team checks it', 'A person compares it with your photos, usually within 24 hours.'],
  ['Get your ✓', 'Everyone sees the tick next to your name.'],
];

/** "Get verified": why and how (approved mockup). */
export function GetVerifiedScreen() {
  const colors = useColors();
  const s = useKitScale();
  const router = useRouter();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/my-profile'));
  return (
    <SetupFrame
      title="Get verified"
      subtitle="Show people you're really you. It's optional and free."
      button="Upload my ID"
      onNext={() => router.push('/verify/upload')}
      onBack={back}
      secondary="Not now"
      onSecondary={back}
      scroll
    >
      <View style={{ gap: s(12) }}>
        {STEPS.map(([title, text], i) => (
          <View
            key={title}
            style={{
              flexDirection: 'row',
              gap: s(14),
              padding: s(16),
              borderRadius: s(18),
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          >
            <GradientView
              gradient={gradients.tagline}
              style={{
                width: s(32),
                height: s(32),
                borderRadius: s(16),
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <KitText style={{ fontFamily: fonts.bold, fontSize: s(15), color: colors.offWhite }}>
                {String(i + 1)}
              </KitText>
            </GradientView>
            <View style={{ flex: 1 }}>
              <KitText style={{ fontFamily: fonts.semiBold, fontSize: s(15), color: colors.white }}>
                {title}
              </KitText>
              <KitText
                style={{
                  marginTop: s(2),
                  fontFamily: fonts.regular,
                  fontSize: s(13),
                  lineHeight: s(19),
                  color: colors.muted,
                }}
              >
                {text}
              </KitText>
            </View>
          </View>
        ))}
      </View>
      <View style={{ marginTop: s(18), flexDirection: 'row', gap: s(10) }}>
        <SvgXml xml={shieldSvg.replaceAll('#F7F4FF', colors.white)} width={s(20)} height={s(20)} />
        <KitText
          style={{
            flex: 1,
            fontFamily: fonts.regular,
            fontSize: s(13),
            lineHeight: s(19),
            color: colors.muted,
          }}
        >
          Only the Reyva review team sees your ID. It is never shown on your profile and is deleted
          as soon as it has been checked.
        </KitText>
      </View>
    </SetupFrame>
  );
}

/** Takes a photo with the camera or picks one from the library (web: library only). */
async function pickIdPhoto(): Promise<string | null> {
  const fromLibrary = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    return res.canceled ? null : res.assets[0].uri;
  };
  if (Platform.OS === 'web') return fromLibrary();
  const choice = await new Promise<'camera' | 'library' | null>((resolve) =>
    Alert.alert('Add a photo of your ID', undefined, [
      { text: 'Take photo', onPress: () => resolve('camera') },
      { text: 'Choose from library', onPress: () => resolve('library') },
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(null) },
    ]),
  );
  if (choice === 'library') return fromLibrary();
  if (choice !== 'camera') return null;
  const { granted } = await ImagePicker.requestCameraPermissionsAsync();
  if (!granted) return fromLibrary();
  const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.9 });
  return res.canceled ? null : res.assets[0].uri;
}

function IdSlot({
  label,
  uri,
  onPick,
}: {
  label: string;
  uri: string | null;
  onPick: (uri: string) => void;
}) {
  const colors = useColors();
  const s = useKitScale();
  return (
    <View style={{ flex: 1 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          uri ? `${label} of your ID, replace photo` : `Add ${label.toLowerCase()} of your ID`
        }
        onPress={() => pickIdPhoto().then((u) => u && onPick(u))}
        style={{
          height: s(120),
          borderRadius: s(18),
          borderWidth: 2,
          borderStyle: uri ? 'solid' : 'dashed',
          borderColor: uri ? colors.violet : colors.border,
          backgroundColor: colors.surface,
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        {uri ? (
          <Image source={{ uri }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
        ) : (
          <View
            style={{
              width: s(40),
              height: s(40),
              borderRadius: s(20),
              backgroundColor: colors.violet,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <SvgXml xml={plusSvg} width={s(22)} height={s(22)} />
          </View>
        )}
      </Pressable>
      <KitText
        style={{
          marginTop: s(6),
          fontFamily: fonts.medium,
          fontSize: s(13),
          color: colors.muted,
          textAlign: 'center',
        }}
      >
        {label}
      </KitText>
    </View>
  );
}

/** "Upload your ID" (approved mockup): ID type, then the front and back photos. */
export function UploadIdScreen({ me }: { me: UserProfile }) {
  const s = useKitScale();
  const router = useRouter();
  const [idType, setIdType] = useState<IdType | null>(null);
  const [front, setFront] = useState<string | null>(null);
  const [back, setBack] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!idType || !front) return;
    setBusy(true);
    setError(null);
    try {
      const photos = needsBack(idType) && back ? [front, back] : [front];
      await backend.submitVerification(me.uid, idType, photos);
      router.dismissTo('/my-profile');
    } catch {
      setError('Your ID could not be sent. Please try again.');
      setBusy(false);
    }
  };

  return (
    <SetupFrame
      title="Upload your ID"
      subtitle="Take a clear photo of a valid, government-issued ID. All four corners in view, no glare."
      button="Submit for review"
      onNext={submit}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/my-profile'))}
      disabled={!canSubmit(idType, front, back)}
      busy={busy}
      error={error}
      scroll
    >
      <Label top={0}>Type of ID</Label>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: s(8) }}>
        {ID_TYPES.map((t) => (
          <ToggleChip
            key={t.key}
            label={t.label}
            on={idType === t.key}
            onPress={() => setIdType(t.key)}
          />
        ))}
      </View>
      <Label top={22}>Photos of your ID</Label>
      <View style={{ flexDirection: 'row', gap: s(13) }}>
        <IdSlot
          label={idType === 'passport' ? 'Photo page' : 'Front'}
          uri={front}
          onPick={setFront}
        />
        {!idType || needsBack(idType) ? (
          <IdSlot label="Back" uri={back} onPick={setBack} />
        ) : (
          <View style={{ flex: 1 }} />
        )}
      </View>
      <Hint>The name and date of birth must match your profile.</Hint>
    </SetupFrame>
  );
}
