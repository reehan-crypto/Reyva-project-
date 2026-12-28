import { Image } from 'expo-image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BioCard,
  Chip,
  ChipGroup,
  KitText,
  type ProfileAction,
  ScreenBackground,
  TabBar,
  type TabKey,
} from '@/components/kit';
import { useRouter } from 'expo-router';

import { BackButton, TextButton } from '@/features/auth/parts';
import { LimitSheet, UpgradeSheet, useAllowance, useStorePrices } from '@/features/billing';
import { formatPrice, planWith, untilMidnight } from '@/features/billing/plans';
import type { PaidPlanId } from '@/features/billing';
import { SafetySheet } from '@/features/chat/SafetySheet';
import { NoteSheet } from '@/features/foryou/NoteSheet';
import { LiveFacesButton } from '@/features/quickmeet/LiveFacesButton';
import { askOnce } from '@/features/notifications/PushRegistration';
import {
  backend,
  canLike,
  type DeckProfile,
  flagOf,
  languageName,
  nationalityName,
  type SwipeAction,
  type UserProfile,
} from '@/features/data';
import { fonts, themed, useKitScale } from '@/theme';

import { holdLike, pendingLikes } from './pendingLikes';
import { FitCard } from './FitCard';
import { PhotoSheet } from './PhotoSheet';
import { useRewind } from './Rewind';
import { type SwipeDirection, SwipeCard } from './SwipeCard';

const LOGO_RATIO = 278 / 900;

/** The "Add a photo" sheet shows on the first photo-less Like of each app session. */
let photoSheetShown = false;

type Props = {
  /** The signed-in person: decides who appears and which interests are shared. */
  me: UserProfile;
  /** A tab other than Home was tapped. */
  onTab?: (tab: TabKey) => void;
};

/**
 * Home: the kit's profile card with the full profile under it. Swipe right (or tap the heart)
 * to like, left (or the cross) to pass, the star to super like. People come from the backend in
 * the order of the matching rules; each swipe is saved.
 */
/**
 * Home. The upgrade sheet sits outside the deck so it stays open (and shows "You're on …")
 * while Home switches from "That's today's swipes" back to the cards after a purchase.
 */
export function ProfileScreen(props: Props) {
  const [upgrade, setUpgrade] = useState(false);
  return (
    <>
      <Home {...props} setUpgrade={setUpgrade} />
      <UpgradeSheet me={props.me} visible={upgrade} onClose={() => setUpgrade(false)} />
    </>
  );
}

function Home({ me, onTab, setUpgrade }: Props & { setUpgrade: (open: boolean) => void }) {
  const styles = useStyles();
  const s = useKitScale();
  const insets = useSafeAreaInsets();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [index, setIndex] = useState(0);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [command, setCommand] = useState<{ direction: SwipeDirection; n: number }>();
  const progress = useSharedValue(0);

  const [deck, setDeck] = useState<DeckProfile[] | null>(null);
  const [sheet, setSheet] = useState(false);
  const [photoSheet, setPhotoSheet] = useState(false);
  const [limitSheet, setLimitSheet] = useState<'swipes' | 'stars' | null>(null);
  const router = useRouter();
  // Daily limits of the person's plan (the server rules enforce them; this keeps Home honest).
  const { swipesLeft, starsLeft, notesLeft, plan: myPlan, now, settings } = useAllowance(me.uid);
  // Like with a note: hold the ♥ (the card looks the same; a tap still just likes).
  const [noteSheet, setNoteSheet] = useState(false);
  const note = useRef<string | undefined>(undefined);
  // Rewind (A+): hold ✕ brings back the last card; a tip teaches it after the first passes.
  const [returning, setReturning] = useState<SwipeDirection>();
  const rw = useRewind({
    me,
    plan: myPlan,
    onPlans: () => setUpgrade(true),
    restore: (uid, way) => {
      const at = deck?.findIndex((p) => p.uid === uid) ?? -1;
      if (at < 0) return false;
      progress.set(0);
      setPhotoIndex(0);
      setCommand(undefined);
      setReturning(way);
      setIndex(at);
      scroll.current?.scrollTo({ y: 0, animated: false });
      return true;
    },
  });
  const clearRewind = rw.clear;
  const storePrices = useStorePrices(settings);
  const outOfSwipes = swipesLeft === 0;
  const priceOf = (id: PaidPlanId) =>
    storePrices[id] ?? formatPrice(settings.prices[id].USD, 'USD');
  const nextPlan: PaidPlanId | null =
    myPlan === 'free'
      ? 'standard'
      : myPlan === 'standard'
        ? 'advanced'
        : myPlan === 'advanced'
          ? 'professional'
          : null;
  const upgradeText =
    limitSheet === 'swipes'
      ? `go unlimited with Standard from ${priceOf('standard')} a month`
      : nextPlan
        ? `get ${settings.limits[nextPlan].superLikesPerDay} a day with ${planWith(nextPlan, settings.limits).name} from ${priceOf(nextPlan)} a month`
        : undefined;

  // First visit after setup: the phone asks once whether Reyva may send notifications.
  useEffect(() => {
    askOnce(me.uid).catch(() => undefined);
  }, [me.uid]);

  // A new match (a like back, now or while Home is open) shows "It's a Match!".
  const known = useRef<Set<string> | null>(null);
  useEffect(
    () =>
      backend.onMatches(me.uid, (matches) => {
        const ids = new Set(matches.map((m) => m.id));
        const before = known.current;
        known.current = ids;
        if (!before) return;
        const fresh = matches.find((m) => !before.has(m.id) && !m.lastMessage);
        if (fresh) router.push(`/match/${fresh.id}`);
      }),
    [me.uid, router],
  );

  const load = useCallback(() => {
    Promise.all([backend.loadDeck(me), pendingLikes(me.uid)])
      .then(([d, held]) => {
        // People liked before adding a photo are waiting to be sent: don't show them again.
        const waiting = new Set(held.map((l) => l.to));
        setDeck(d.filter((p) => !waiting.has(p.uid)));
        clearRewind();
        setIndex(0);
        setPhotoIndex(0);
      })
      .catch(() => setDeck([]));
  }, [me, clearRewind]);
  useEffect(load, [load]);

  const profile = deck?.[index];
  const next = deck?.[index + 1];

  const onSwiped = (direction: SwipeDirection) => {
    if (!profile) return;
    const action: SwipeAction =
      direction === 'right' ? 'like' : direction === 'left' ? 'pass' : 'star';
    if (action !== 'pass' && !canLike(me)) {
      // No photo yet: the like is kept on the phone and sent once a photo is added.
      holdLike(me.uid, { to: profile.uid, action }).catch(() => undefined);
      rw.clear();
      if (!photoSheetShown) {
        photoSheetShown = true;
        setPhotoSheet(true);
      }
    } else {
      // Saved in the background; a like back turns into a match on the server.
      const extras = action === 'like' && note.current ? { note: note.current } : undefined;
      const sent = backend.swipe(me.uid, profile.uid, action, extras).catch(() => undefined);
      rw.record({ uid: profile.uid, name: profile.name, way: direction, sent }, action === 'pass');
      // That was today's last one: say so right away.
      if (swipesLeft === 1) setLimitSheet('swipes');
    }
    note.current = undefined;
    progress.set(0);
    setPhotoIndex(0);
    setCommand(undefined);
    setReturning(undefined);
    setIndex((i) => i + 1);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };

  /** Hidden, blocked or reported from Hide and Report: move on without saving a swipe. */
  const skip = () => {
    rw.clear();
    progress.set(0);
    setPhotoIndex(0);
    setCommand(undefined);
    setIndex((i) => i + 1);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };

  const onAction = (action: ProfileAction) => {
    const direction: SwipeDirection | undefined =
      action === 'like'
        ? 'right'
        : action === 'pass'
          ? 'left'
          : action === 'star'
            ? 'up'
            : undefined;
    if (direction && outOfSwipes) return setLimitSheet('swipes');
    if (action === 'star' && starsLeft === 0) return setLimitSheet('stars');
    if (direction) setCommand((c) => ({ direction, n: (c?.n ?? 0) + 1 }));
  };

  /** Hold ♥: the note sheet (no photo yet: the photo sheet, as for a normal like). */
  const onLongAction = (action: ProfileAction) => {
    // Hold ✕: Rewind (Free: the "comes with Standard" sheet).
    if (action === 'pass') return rw.hold();
    if (action !== 'like') return;
    if (outOfSwipes) return setLimitSheet('swipes');
    if (!canLike(me)) return setPhotoSheet(true);
    setNoteSheet(true);
  };

  const tabHeight = s(73) + insets.bottom;
  if (!deck) return <ScreenBackground blobs={false} />;
  if (profile && outOfSwipes) {
    // Free plan, today's swipes used: the deck waits until Maldives midnight.
    return (
      <ScreenBackground blobs={false}>
        <View style={[styles.empty, { paddingBottom: tabHeight }]}>
          <KitText
            style={[styles.heading, { fontSize: s(18), lineHeight: s(27), textAlign: 'center' }]}
          >
            That’s today’s swipes
          </KitText>
          <KitText
            style={[styles.hide, { fontSize: s(14), lineHeight: s(21), textAlign: 'center' }]}
          >
            {`More people in ${untilMidnight(now)}. Your matches and chats stay free.`}
          </KitText>
          <TextButton label="See plans" onPress={() => setUpgrade(true)} />
        </View>
        <View style={styles.tabBar}>
          <TabBar active="home" onPress={onTab} />
        </View>
        <LimitSheet
          visible={limitSheet !== null}
          kind={limitSheet ?? 'swipes'}
          perDay={
            limitSheet === 'stars'
              ? settings.limits[myPlan].superLikesPerDay
              : (settings.limits[myPlan].swipesPerDay ?? 0)
          }
          upgradeText={upgradeText}
          now={now}
          onUpgrade={() => {
            setLimitSheet(null);
            // Let the first sheet slide away (iOS shows one modal at a time).
            setTimeout(() => setUpgrade(true), 350);
          }}
          onClose={() => {
            const kind = limitSheet;
            setLimitSheet(null);
            if (kind === 'swipes') onTab?.('chat');
          }}
        />
      </ScreenBackground>
    );
  }
  if (!profile) {
    return (
      <ScreenBackground blobs={false}>
        <View style={[styles.empty, { paddingBottom: tabHeight }]}>
          <KitText
            style={[styles.heading, { fontSize: s(18), lineHeight: s(27), textAlign: 'center' }]}
          >
            {"You've seen everyone nearby for now"}
          </KitText>
          <KitText
            style={[styles.hide, { fontSize: s(14), lineHeight: s(21), textAlign: 'center' }]}
          >
            New people show up as they join. You can also widen your match preferences.
          </KitText>
          {backend.resetDemo ? (
            <TextButton
              label="See them again"
              onPress={() => backend.resetDemo?.(me.uid).then(load)}
            />
          ) : null}
        </View>
        <View style={styles.tabBar}>
          <TabBar active="home" onPress={onTab} />
        </View>
      </ScreenBackground>
    );
  }
  return (
    <ScreenBackground blobs={false}>
      <ScrollView
        ref={scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: insets.top + s(26),
          paddingBottom: tabHeight + s(32),
          paddingHorizontal: s(20),
        }}
      >
        {/* Logo and the Live faces button (the only addition to the approved Home). */}
        <View
          style={{
            height: s(40),
            marginBottom: s(8),
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Image
            source={require('../../../assets/brand/reyva-logo.png')}
            accessibilityLabel="Reyva"
            contentFit="contain"
            style={{ height: s(24), width: s(24) / LOGO_RATIO }}
          />
          <LiveFacesButton me={me} />
        </View>
        <FitCard reserved={insets.top + s(26) + s(48) + tabHeight + s(12)}>
          {/* The next card waits behind; keys keep each card's own motion when it moves up. */}
          {next && (
            <SwipeCard
              key={next.uid}
              profile={next}
              isTop={false}
              photoIndex={0}
              onPhotoChange={() => {}}
              onAction={() => {}}
              onSwiped={() => {}}
              progress={progress}
            />
          )}
          <SwipeCard
            key={profile.uid}
            profile={profile}
            isTop
            photoIndex={photoIndex}
            onPhotoChange={setPhotoIndex}
            swipeable={!outOfSwipes}
            command={command}
            onAction={onAction}
            onLongAction={onLongAction}
            onSwiped={onSwiped}
            returning={returning}
            progress={progress}
          />
          {rw.overlay}
        </FitCard>

        <ProfileDetails profile={profile} viewer={me} onHideReport={() => setSheet(true)} />
      </ScrollView>

      <View style={styles.tabBar}>
        <TabBar active="home" onPress={onTab} />
      </View>
      <SafetySheet
        me={me}
        person={profile}
        visible={sheet}
        onClose={() => setSheet(false)}
        onDone={() => {
          setSheet(false);
          skip();
        }}
      />
      <LimitSheet
        visible={limitSheet !== null}
        kind={limitSheet ?? 'swipes'}
        perDay={
          limitSheet === 'stars'
            ? settings.limits[myPlan].superLikesPerDay
            : (settings.limits[myPlan].swipesPerDay ?? 0)
        }
        upgradeText={upgradeText}
        now={now}
        onUpgrade={() => {
          setLimitSheet(null);
          setTimeout(() => setUpgrade(true), 350);
        }}
        onClose={() => {
          const kind = limitSheet;
          setLimitSheet(null);
          if (kind === 'swipes') onTab?.('chat');
        }}
      />
      <NoteSheet
        person={profile}
        visible={noteSheet}
        notesLeft={notesLeft}
        perDay={settings.limits[myPlan].notesPerDay ?? 0}
        now={now}
        onSend={(text) => {
          note.current = text;
          setNoteSheet(false);
          setCommand((c) => ({ direction: 'right', n: (c?.n ?? 0) + 1 }));
        }}
        onUpgrade={() => {
          setNoteSheet(false);
          setTimeout(() => setUpgrade(true), 350);
        }}
        onClose={() => setNoteSheet(false)}
      />
      {rw.sheet}
      <PhotoSheet
        visible={photoSheet}
        onClose={() => setPhotoSheet(false)}
        onAddPhotos={() => {
          setPhotoSheet(false);
          router.push('/my-profile/edit');
        }}
      />
    </ScreenBackground>
  );
}

/**
 * Everything under the card: Bio card, interests, about me (with nationality), looking for,
 * languages, and (for other people) Recommend to a friend / Hide and Report. Interests and
 * languages shared with the viewer are highlighted.
 */
export function ProfileDetails({
  profile,
  viewer,
  actions = true,
  onHideReport,
}: {
  profile: UserProfile;
  viewer?: UserProfile;
  actions?: boolean;
  /** Opens the Hide and Report sheet. */
  onHideReport?: () => void;
}) {
  const styles = useStyles();
  const s = useKitScale();
  const shared = new Set((viewer?.interests ?? []).map((i) => i.toLowerCase()));
  return (
    <>
      {profile.bio || profile.bioTags.length ? (
        <View style={{ marginTop: s(20) }}>
          <BioCard bio={profile.bio} tags={profile.bioTags} />
        </View>
      ) : null}

      {/* Sections someone hasn't filled in yet are left out. */}
      {profile.interests.length ? (
        <Section title="My Interest">
          {profile.interests.map((i) => (
            <Chip
              key={i}
              label={i}
              variant={shared.has(i.toLowerCase()) ? 'selected' : 'outline'}
            />
          ))}
        </Section>
      ) : null}
      {profile.nationalities.length || profile.aboutMe.length ? (
        <Section title="About me">
          {profile.nationalities.map((n) => (
            <Chip key={n} label={`${flagOf(n)} ${nationalityName(n)}`} />
          ))}
          {profile.aboutMe.map((t) => (
            <Chip key={t} label={t} />
          ))}
        </Section>
      ) : null}
      {profile.lookingFor.length ? (
        <Section title="I am looking for">
          {profile.lookingFor.map((t) => (
            <Chip key={t} label={t} />
          ))}
        </Section>
      ) : null}
      {profile.languages.length ? (
        <Section title="Languages">
          {profile.languages.map((l) => (
            <Chip
              key={l}
              label={languageName(l)}
              variant={!!viewer?.languages.includes(l) ? 'selected' : 'outline'}
            />
          ))}
        </Section>
      ) : null}

      {actions ? (
        <>
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.recommend,
              {
                marginTop: s(44),
                marginHorizontal: s(16),
                height: s(53),
                borderRadius: s(14),
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <KitText style={[styles.recommendText, { fontSize: s(16), lineHeight: s(24) }]}>
              Recommend to a friend
            </KitText>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={onHideReport}
            hitSlop={8}
            style={{ marginTop: s(8), alignSelf: 'center' }}
          >
            <KitText style={[styles.hide, { fontSize: s(12), lineHeight: s(18) }]}>
              Hide and Report
            </KitText>
          </Pressable>
        </>
      ) : null}
    </>
  );
}

/** "Preview": your own profile as other people see it. */
export function ProfilePreview({ me }: { me: UserProfile }) {
  const styles = useStyles();
  const s = useKitScale();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [photoIndex, setPhotoIndex] = useState(0);
  const progress = useSharedValue(0);
  const card: DeckProfile = { ...me, distanceKm: null, sharesLanguage: true };
  return (
    <ScreenBackground blobs={false}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: insets.top + s(20),
          paddingBottom: insets.bottom + s(40),
          paddingHorizontal: s(20),
        }}
      >
        <View
          style={{ flexDirection: 'row', alignItems: 'center', gap: s(14), marginBottom: s(20) }}
        >
          <BackButton
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/my-profile'))}
          />
          <KitText
            style={[styles.heading, { fontFamily: fonts.bold, fontSize: s(24), lineHeight: s(32) }]}
          >
            Preview
          </KitText>
        </View>
        <View style={{ height: s(634) }}>
          <SwipeCard
            profile={card}
            isTop
            swipeable={false}
            photoIndex={photoIndex}
            onPhotoChange={setPhotoIndex}
            onAction={() => {}}
            onSwiped={() => {}}
            progress={progress}
          />
        </View>
        <ProfileDetails profile={me} actions={false} />
      </ScrollView>
    </ScreenBackground>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const styles = useStyles();
  const s = useKitScale();
  return (
    <View style={{ marginTop: s(32) }}>
      <KitText style={[styles.heading, { fontSize: s(18), lineHeight: s(27) }]}>{title}</KitText>
      <View style={{ marginTop: s(8) }}>
        <ChipGroup>{children}</ChipGroup>
      </View>
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    heading: { fontFamily: fonts.semiBold, color: colors.heading },
    recommend: {
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderColor: colors.recommendBorder,
    },
    recommendText: { fontFamily: fonts.regular, color: colors.white },
    hide: { fontFamily: fonts.regular, color: colors.mutedText },
    tabBar: { position: 'absolute', left: 0, right: 0, bottom: 0 },
    empty: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 40,
      gap: 12,
    },
  }),
);
