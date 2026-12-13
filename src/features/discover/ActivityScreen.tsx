import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import { GradientView, KitText, ScreenBackground } from '@/components/kit';
import { BackButton, PrimaryButton, TextButton } from '@/features/auth/parts';
import { photoSource } from '@/features/chat/parts';
import type { UserProfile } from '@/features/data';
import { fonts, gradients, useColors, useKitScale } from '@/theme';

import { categoryById } from './categories';
import {
  calendarSvg,
  checkSvg,
  chevronSvg,
  clockSvg,
  hourglassSvg,
  icon,
  pinSvg,
  usersSvg,
} from './icons';
import { ImagePager, InfoRow } from './parts';
import { clock, joinByLine, joinState, shortDate, spotsLeft, whenLine } from './rules';
import {
  joinActivity,
  leaveActivity,
  useActivity,
  useJoined,
  useNow,
  useParticipants,
} from './store';

/** Initials on the brand gradient, for organisers and people without a photo. */
export function Initials({ name, size }: { name: string; size: number }) {
  const s = useKitScale();
  const colors = useColors();
  const letters = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
  return (
    <GradientView
      gradient={gradients.tagline}
      style={{
        width: s(size),
        height: s(size),
        borderRadius: s(size / 2),
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <KitText style={{ fontFamily: fonts.bold, fontSize: s(size * 0.36), color: colors.offWhite }}>
        {letters}
      </KitText>
    </GradientView>
  );
}

/** Stat chip (design: Space Profile stats, 78 × 48, radius 8, icon over a small label). */
function Stat({ svg, label, accent }: { svg: string; label: string; accent?: boolean }) {
  const s = useKitScale();
  const colors = useColors();
  return (
    <View
      style={{
        flex: 1,
        height: s(58),
        borderRadius: s(10),
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        alignItems: 'center',
        justifyContent: 'center',
        gap: s(4),
      }}
    >
      <SvgXml xml={icon(svg, accent ? colors.pink : colors.white)} width={s(20)} height={s(20)} />
      <KitText
        numberOfLines={1}
        style={{
          fontFamily: fonts.medium,
          fontSize: s(10.5),
          lineHeight: s(14),
          color: colors.muted,
          paddingHorizontal: s(4),
        }}
      >
        {label}
      </KitText>
    </View>
  );
}

/** Activity details (design: Space Profile + About + Join). */
export function ActivityScreen({ id, me }: { id: string; me: UserProfile }) {
  const s = useKitScale();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const activity = useActivity(id);
  const joined = useJoined(id, me.uid);
  const now = useNow();
  const people = useParticipants(id, me.uid);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(false);
  const [width, setWidth] = useState(0);

  if (activity === undefined) {
    return (
      <ScreenBackground blobs={false}>
        <ActivityIndicator color={colors.violet} style={{ marginTop: insets.top + s(120) }} />
      </ScreenBackground>
    );
  }
  if (!activity) {
    return (
      <ScreenBackground blobs={false}>
        <View style={{ paddingTop: insets.top + s(16), paddingHorizontal: s(20), gap: s(20) }}>
          <BackButton onPress={() => router.replace('/discover')} />
          <KitText style={{ fontFamily: fonts.medium, fontSize: s(16), color: colors.white }}>
            This activity is no longer available.
          </KitText>
        </View>
      </ScreenBackground>
    );
  }

  const state = joinState(activity, joined, now);
  const left = spotsLeft(activity);
  const category = categoryById(activity.category);
  const shown = people.slice(0, 5);
  const names = people.slice(0, 2).map((p) => p.name.split(' ')[0]);
  const others = activity.participantCount - names.length;
  const goingText =
    activity.participantCount === 0
      ? 'Be the first to join'
      : others > 0
        ? `${names.join(', ')} and ${others} ${others === 1 ? 'other' : 'others'} are going`
        : `${names.join(' and ')} ${names.length === 1 ? 'is' : 'are'} going`;
  const longText = activity.description.length > 180;

  const needsPhoto = me.photos.length === 0;
  const started = now >= activity.startsAt;
  const act = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScreenBackground blobs={false}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + s(16),
          paddingBottom: insets.bottom + s(140),
          paddingHorizontal: s(20),
        }}
      >
        <BackButton
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/discover'))}
        />

        {/* Cover photos with the organiser badge overlapping (design: Cover 358 × 200 + 80 badge). */}
        <View style={{ marginTop: s(16) }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
          {width ? (
            <ImagePager
              images={activity.images}
              width={width}
              height={s(220)}
              radius={s(18)}
              full
            />
          ) : (
            <View style={{ height: s(220) }} />
          )}
          <View
            style={{
              position: 'absolute',
              top: s(220 - 40),
              alignSelf: 'center',
              padding: s(4),
              borderRadius: s(44),
              backgroundColor: colors.night,
            }}
          >
            {activity.organiser.photo ? (
              <Image
                source={photoSource(activity.organiser.photo)}
                style={{ width: s(80), height: s(80), borderRadius: s(40) }}
              />
            ) : (
              <Initials name={activity.organiser.name} size={80} />
            )}
          </View>
        </View>

        <View
          style={{
            marginTop: activity.images.length > 1 ? s(44) : s(56),
            alignItems: 'center',
            gap: s(4),
          }}
        >
          <KitText
            accessibilityRole="header"
            style={{
              fontFamily: fonts.bold,
              fontSize: s(22),
              lineHeight: s(30),
              color: colors.white,
              textAlign: 'center',
            }}
          >
            {activity.title}
          </KitText>
          <KitText
            style={{
              fontFamily: fonts.regular,
              fontSize: s(13),
              lineHeight: s(19),
              color: colors.muted,
            }}
          >
            {`${category.label} • by ${activity.organiser.name}`}
          </KitText>
        </View>

        <View style={{ flexDirection: 'row', gap: s(10), marginTop: s(18) }}>
          <Stat svg={usersSvg} label={`${activity.participantCount} going`} accent />
          <Stat
            svg={hourglassSvg}
            label={left === null ? 'No limit' : left === 0 ? 'Full' : `${left} spots left`}
          />
          <Stat svg={calendarSvg} label={shortDate(activity.startsAt)} />
          <Stat svg={clockSvg} label={clock(new Date(activity.startsAt))} />
        </View>

        {/* Who's going (design: "859 members including Janvhi Purav and 2 others you may know"). */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Who's going: ${goingText}`}
          onPress={() => router.push({ pathname: '/discover/[id]/people', params: { id } })}
          style={({ pressed }) => ({
            marginTop: s(16),
            flexDirection: 'row',
            alignItems: 'center',
            gap: s(12),
            padding: s(12),
            borderRadius: s(16),
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
            opacity: pressed ? 0.85 : 1,
          })}
        >
          <View style={{ flexDirection: 'row' }}>
            {shown.map((p, i) => (
              <View
                key={p.uid}
                style={{
                  marginLeft: i ? s(-10) : 0,
                  borderRadius: s(18),
                  borderWidth: s(2),
                  borderColor: colors.surface,
                }}
              >
                {p.photo ? (
                  <Image
                    source={photoSource(p.photo)}
                    style={{ width: s(32), height: s(32), borderRadius: s(16) }}
                  />
                ) : (
                  <Initials name={p.name} size={32} />
                )}
              </View>
            ))}
          </View>
          <View style={{ flex: 1 }}>
            <KitText
              style={{
                fontFamily: fonts.semiBold,
                fontSize: s(14),
                lineHeight: s(20),
                color: colors.white,
              }}
            >
              Who&apos;s going
            </KitText>
            <KitText
              numberOfLines={2}
              style={{
                fontFamily: fonts.regular,
                fontSize: s(12),
                lineHeight: s(17),
                color: colors.muted,
              }}
            >
              {goingText}
            </KitText>
          </View>
          <SvgXml xml={icon(chevronSvg, colors.muted)} width={s(20)} height={s(20)} />
        </Pressable>

        <View
          style={{
            marginTop: s(12),
            padding: s(14),
            gap: s(10),
            borderRadius: s(16),
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <InfoRow svg={calendarSvg} text={whenLine(activity.startsAt, activity.endsAt)} />
          <InfoRow
            svg={pinSvg}
            text={
              activity.location.address
                ? `${activity.location.name}, ${activity.location.address}`
                : activity.location.name
            }
          />
          <InfoRow svg={hourglassSvg} text={joinByLine(activity.joinBy)} />
        </View>

        <KitText
          accessibilityRole="header"
          style={{
            marginTop: s(24),
            fontFamily: fonts.semiBold,
            fontSize: s(18),
            lineHeight: s(27),
            color: colors.white,
          }}
        >
          About
        </KitText>
        <KitText
          numberOfLines={more || !longText ? undefined : 4}
          style={{
            marginTop: s(6),
            fontFamily: fonts.regular,
            fontSize: s(14),
            lineHeight: s(22),
            color: colors.white,
            opacity: 0.9,
          }}
        >
          {activity.description}
        </KitText>
        {longText ? (
          <Pressable accessibilityRole="button" onPress={() => setMore((m) => !m)} hitSlop={8}>
            <KitText
              style={{
                marginTop: s(4),
                fontFamily: fonts.semiBold,
                fontSize: s(13),
                color: colors.pink,
              }}
            >
              {more ? 'Less' : 'More'}
            </KitText>
          </Pressable>
        ) : null}

        {/* Organiser (design: About → "Created by"). */}
        <KitText
          accessibilityRole="header"
          style={{
            marginTop: s(24),
            fontFamily: fonts.semiBold,
            fontSize: s(18),
            lineHeight: s(27),
            color: colors.white,
          }}
        >
          Organised by
        </KitText>
        <View style={{ marginTop: s(10), flexDirection: 'row', alignItems: 'center', gap: s(12) }}>
          {activity.organiser.photo ? (
            <Image
              source={photoSource(activity.organiser.photo)}
              style={{ width: s(48), height: s(48), borderRadius: s(24) }}
            />
          ) : (
            <Initials name={activity.organiser.name} size={48} />
          )}
          <View style={{ flex: 1 }}>
            <KitText
              style={{
                fontFamily: fonts.medium,
                fontSize: s(15),
                lineHeight: s(22),
                color: colors.white,
              }}
            >
              {activity.organiser.name}
            </KitText>
            {activity.organiser.about ? (
              <KitText
                style={{
                  fontFamily: fonts.regular,
                  fontSize: s(12),
                  lineHeight: s(17),
                  color: colors.muted,
                }}
              >
                {activity.organiser.about}
              </KitText>
            ) : null}
          </View>
        </View>
      </ScrollView>

      {/* Join bar (design: full-width "Join" button pinned at the bottom). */}
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          paddingHorizontal: s(20),
          paddingTop: s(12),
          paddingBottom: insets.bottom + s(16),
          backgroundColor: colors.night,
          borderTopWidth: 1,
          borderColor: colors.border,
        }}
      >
        {error ? (
          <KitText
            accessibilityLiveRegion="polite"
            style={{
              marginBottom: s(10),
              textAlign: 'center',
              fontFamily: fonts.medium,
              fontSize: s(13),
              color: colors.pink,
            }}
          >
            {error}
          </KitText>
        ) : null}
        {state.kind === 'joined' ? (
          <View
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: s(10) }}>
              <View
                style={{
                  width: s(32),
                  height: s(32),
                  borderRadius: s(16),
                  backgroundColor: `${colors.violet}33`,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <SvgXml xml={icon(checkSvg, colors.violet)} width={s(18)} height={s(18)} />
              </View>
              <View>
                <KitText
                  style={{ fontFamily: fonts.semiBold, fontSize: s(15), color: colors.white }}
                >
                  You&apos;re going
                </KitText>
                <KitText
                  style={{ fontFamily: fonts.regular, fontSize: s(12), color: colors.muted }}
                >
                  {shortDate(activity.startsAt)}
                </KitText>
              </View>
            </View>
            {started ? null : (
              <TextButton
                label={busy ? 'Leaving…' : 'Leave'}
                disabled={busy}
                onPress={() => act(() => leaveActivity(id, me.uid))}
              />
            )}
          </View>
        ) : (
          <PrimaryButton
            label={
              busy
                ? 'Joining…'
                : state.kind === 'open' && needsPhoto
                  ? 'Add a photo to join'
                  : state.kind === 'open'
                    ? 'Join activity'
                    : state.kind === 'full'
                      ? 'This activity is full'
                      : state.kind === 'closed'
                        ? 'Joining has closed'
                        : 'This activity has ended'
            }
            disabled={busy || state.kind !== 'open'}
            onPress={() =>
              needsPhoto ? router.push('/my-profile/edit') : act(() => joinActivity(id, me))
            }
          />
        )}
      </View>
    </ScreenBackground>
  );
}
