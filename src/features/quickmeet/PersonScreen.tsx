import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import { GradientView, KitText, ScreenBackground } from '@/components/kit';
import { BackButton } from '@/features/auth/parts';
import { useAllowance } from '@/features/billing';
import { SafetySheet } from '@/features/chat/SafetySheet';
import {
  backend,
  isLive,
  languageName,
  PLAN_INFO,
  WHEN_LABEL,
  type QuickMeetPerson,
  type QuickMeetPlan,
  type UserProfile,
} from '@/features/data';
import { NoteSheet } from '@/features/foryou/NoteSheet';
import { Glass, photoSource, Tag, useGlass } from '@/features/foryou/parts';
import { NameTick } from '@/features/verify/VerifiedTick';
import { fonts, gradients, useColors, useKitScale } from '@/theme';

import { seenPeople } from './hooks';
import { heartLineSvg, PlanIcon } from './icons';
import { LikesYouLabel } from './PlanListScreen';
import { useQuickMeetLike } from './useLike';

const moreSvg =
  '<svg viewBox="0 0 24 24" fill="#FFFFFF"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';
const mailSvg =
  '<svg viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="6" width="17" height="12" rx="2.5"/><path d="M4 7l8 6 8-6"/></svg>';

/**
 * Someone in Quick Meet: big photo, name, plan, a short bio and three choices. ✕ passes, ✉ likes
 * with a note (paid plans), ♥ likes. Only their area shows, never the distance.
 */
export function QuickMeetPersonScreen({
  me,
  uid,
  plan: fromPlan,
}: {
  me: UserProfile;
  uid: string;
  plan?: QuickMeetPlan;
}) {
  const s = useKitScale();
  const colors = useColors();
  const g = useGlass();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/quick-meet'));
  const [person, setPerson] = useState<QuickMeetPerson | null>(seenPeople.get(uid) ?? null);
  const [photo, setPhoto] = useState(0);
  const [note, setNote] = useState(false);
  const [safety, setSafety] = useState(false);
  const [bioOpen, setBioOpen] = useState(false);
  const { height: screenH } = useWindowDimensions();
  const { notesLeft, plan: myPlan, now, settings } = useAllowance(me.uid);
  const { like, pass, sheets, openUpgrade } = useQuickMeetLike(me, back);

  useEffect(() => {
    if (person) return;
    backend
      .getProfile(uid)
      .then((p) => {
        if (p && isLive(p.quickMeet, Date.now()))
          setPerson({ ...p, quickMeet: p.quickMeet, distanceKm: null, sharesLanguage: false });
        else back();
      })
      .catch(back);
  }, [uid]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!person) return <ScreenBackground blobs={false} />;
  const plan = fromPlan ?? person.quickMeet.plan;
  const info = PLAN_INFO[person.quickMeet.plan];
  const photos = person.photos.length ? person.photos : [undefined];
  // The photo leaves room for the name, bio preview and the three buttons on short phones.
  const h = Math.min(s(520), screenH * 0.56);

  return (
    <ScreenBackground blobs={false}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + s(40) }}
      >
        <View style={{ height: h }}>
          <Image
            source={photoSource(photos[photo])}
            contentFit="cover"
            accessibilityLabel={`${person.name}'s photo`}
            style={StyleSheet.absoluteFill}
          />
          <GradientView
            gradient={{
              angle: 180,
              stops: [
                { color: '#00000059', at: 0 },
                { color: '#00000000', at: 0.25 },
                { color: '#08060E00', at: 0.55 },
                { color: colors.night, at: 1 },
              ],
            }}
            style={StyleSheet.absoluteFill}
          />
          {/* Tap the left or right side for the previous or next photo. */}
          <View style={[StyleSheet.absoluteFill, { flexDirection: 'row' }]}>
            <Pressable
              accessibilityLabel="Previous photo"
              style={{ flex: 1 }}
              onPress={() => setPhoto((p) => Math.max(0, p - 1))}
            />
            <Pressable
              accessibilityLabel="Next photo"
              style={{ flex: 1 }}
              onPress={() => setPhoto((p) => Math.min(photos.length - 1, p + 1))}
            />
          </View>
          {photos.length > 1 ? (
            <View
              style={{
                position: 'absolute',
                top: insets.top + s(10),
                left: s(20),
                right: s(20),
                flexDirection: 'row',
                gap: s(4),
              }}
              pointerEvents="none"
            >
              {photos.map((_, i) => (
                <View
                  key={i}
                  style={{
                    flex: 1,
                    height: s(3),
                    borderRadius: s(2),
                    backgroundColor: i === photo ? '#FFFFFF' : '#FFFFFF55',
                  }}
                />
              ))}
            </View>
          ) : null}
          <View
            style={{
              position: 'absolute',
              top: insets.top + s(22),
              left: s(20),
              right: s(20),
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <BackButton onPress={back} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Hide and Report"
              hitSlop={10}
              onPress={() => setSafety(true)}
              style={{
                width: s(44),
                height: s(44),
                borderRadius: s(22),
                backgroundColor: '#00000059',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <SvgXml xml={moreSvg} width={s(22)} height={s(22)} />
            </Pressable>
          </View>
          <View
            pointerEvents="none"
            style={{ position: 'absolute', left: s(20), right: s(20), bottom: s(8), gap: s(6) }}
          >
            {person.likesYou ? (
              <View style={{ alignSelf: 'flex-start' }}>
                <LikesYouLabel />
              </View>
            ) : null}
            <NameTick verified={person.verified} size={s(22)} gap={s(8)}>
              <KitText style={{ fontFamily: fonts.bold, fontSize: s(30), color: colors.offWhite }}>
                {`${person.name}, ${person.age}`}
              </KitText>
            </NameTick>
            {person.location?.place ? (
              <KitText style={{ fontFamily: fonts.regular, fontSize: s(14), color: '#E9E3F5' }}>
                {`${person.location.place} area`}
              </KitText>
            ) : null}
            <View
              style={{
                alignSelf: 'flex-start',
                flexDirection: 'row',
                alignItems: 'center',
                gap: s(6),
                paddingHorizontal: s(10),
                height: s(28),
                borderRadius: s(14),
                backgroundColor: `${info.color}2E`,
                borderWidth: 1,
                borderColor: `${info.color}88`,
              }}
            >
              <PlanIcon plan={person.quickMeet.plan} size={s(14)} color={info.color} width={2} />
              <KitText
                style={{ fontFamily: fonts.semiBold, fontSize: s(12), color: colors.offWhite }}
              >
                {`${info.name} · ${WHEN_LABEL[person.quickMeet.when].toLowerCase()}`}
              </KitText>
            </View>
          </View>
        </View>

        <View style={{ paddingHorizontal: s(20), marginTop: s(12) }}>
          {person.bio || person.languages.length ? (
            <Glass style={{ padding: s(16), gap: s(10) }}>
              {person.bio ? (
                // Same as the Home card (bio option A): two lines, then More / Less.
                <View>
                  <KitText
                    numberOfLines={bioOpen ? undefined : 2}
                    style={{
                      fontFamily: fonts.regular,
                      fontSize: s(14),
                      lineHeight: s(21),
                      color: colors.white,
                    }}
                  >
                    {person.bio}
                  </KitText>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={bioOpen ? 'Show less of the bio' : 'Read full bio'}
                    hitSlop={10}
                    onPress={() => setBioOpen((o) => !o)}
                    style={{ alignSelf: 'flex-start', marginTop: s(2) }}
                  >
                    <KitText
                      style={{ fontFamily: fonts.semiBold, fontSize: s(13), color: colors.pink }}
                    >
                      {bioOpen ? 'Less' : 'More'}
                    </KitText>
                  </Pressable>
                </View>
              ) : null}
              {person.languages.length && (bioOpen || !person.bio) ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: s(6) }}>
                  {person.languages.map((l) => (
                    <Tag key={l} label={languageName(l)} />
                  ))}
                </View>
              ) : null}
            </Glass>
          ) : null}

          <View
            style={{
              marginTop: s(22),
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: s(22),
            }}
          >
            <RoundButton
              label={`Pass on ${person.name}`}
              size={56}
              glass={g.fill}
              line={g.line}
              onPress={() => {
                pass(person);
                back();
              }}
            >
              <KitText style={{ fontSize: s(20), color: colors.white }}>✕</KitText>
            </RoundButton>
            <RoundButton
              label={`Like ${person.name} with a note`}
              size={46}
              glass={g.fill}
              line={g.line}
              onPress={() => setNote(true)}
            >
              <SvgXml
                xml={g.light ? mailSvg.replace('#FFFFFF', '#1B1142') : mailSvg}
                width={s(20)}
                height={s(20)}
              />
            </RoundButton>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Like ${person.name}`}
              onPress={() => like(person, plan)}
              style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
            >
              <GradientView
                gradient={gradients.tagline}
                style={{
                  width: s(74),
                  height: s(74),
                  borderRadius: s(37),
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: `0px ${s(8)}px ${s(30)}px 0px #FF2B9D66`,
                }}
              >
                {/* A View: GradientView's fill paints over bare SVG children. */}
                <View>
                  <SvgXml xml={heartLineSvg('#FFFFFF')} width={s(30)} height={s(30)} />
                </View>
              </GradientView>
            </Pressable>
          </View>
          <KitText
            style={{
              marginTop: s(14),
              textAlign: 'center',
              fontFamily: fonts.regular,
              fontSize: s(12),
              color: colors.muted,
            }}
          >
            Chat opens when you both like each other.
          </KitText>
        </View>
      </ScrollView>
      <NoteSheet
        person={person}
        visible={note}
        notesLeft={notesLeft}
        perDay={settings.limits[myPlan].notesPerDay ?? 0}
        now={now}
        onSend={(text) => {
          setNote(false);
          like(person, plan, text);
        }}
        onUpgrade={() => {
          setNote(false);
          setTimeout(openUpgrade, 350);
        }}
        onClose={() => setNote(false)}
      />
      <SafetySheet
        me={me}
        person={person}
        visible={safety}
        onClose={() => setSafety(false)}
        onDone={() => {
          setSafety(false);
          back();
        }}
      />
      {sheets}
    </ScreenBackground>
  );
}

function RoundButton({
  label,
  size,
  glass,
  line,
  onPress,
  children,
}: {
  label: string;
  size: number;
  glass: string;
  line: string;
  onPress: () => void;
  children: React.ReactNode;
}) {
  const s = useKitScale();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        width: s(size),
        height: s(size),
        borderRadius: s(size / 2),
        backgroundColor: glass,
        borderWidth: 1,
        borderColor: line,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.8 : 1,
      })}
    >
      {children}
    </Pressable>
  );
}
