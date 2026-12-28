import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { KitText, type ProfileAction } from '@/components/kit';
import { UpgradeSheet, useAllowance } from '@/features/billing';
import { untilMidnight } from '@/features/billing/plans';
import { backend, canLike, type DailyPick, type UserProfile } from '@/features/data';
import { FitCard } from '@/features/profile/FitCard';
import { holdLike } from '@/features/profile/pendingLikes';
import { useRewind } from '@/features/profile/Rewind';
import { type SwipeDirection, SwipeCard } from '@/features/profile/SwipeCard';
import { fonts, useColors, useKitScale } from '@/theme';

import { usePicks } from './hooks';
import { NoteSheet } from './NoteSheet';
import { GlassButton, GlassScreen, GradientButton, Tag, useGlass } from './parts';

/**
 * Today's picks, one at a time: the same plain profile card as Home (nothing added to it) and a
 * "Why you two" glass row under it. Swipes count like Home's.
 */
export function PicksScreen({ me }: { me: UserProfile }) {
  const s = useKitScale();
  const colors = useColors();
  const g = useGlass();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { picks, total } = usePicks(me);
  // The list as it was when the screen opened, so the count reads 2/5, 3/5…
  const [list, setList] = useState<DailyPick[] | null>(null);
  if (picks && !list) setList(picks);
  const [index, setIndex] = useState(0);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [command, setCommand] = useState<{ direction: SwipeDirection; n: number }>();
  const [noteSheet, setNoteSheet] = useState(false);
  const [upgrade, setUpgrade] = useState(false);
  const note = useRef<string | undefined>(undefined);
  const progress = useSharedValue(0);
  const { swipesLeft, starsLeft, notesLeft, plan, now, settings } = useAllowance(me.uid);

  // Rewind works here too (hold ✕), the same as Home.
  const [returning, setReturning] = useState<SwipeDirection>();
  const rw = useRewind({
    me,
    plan,
    onPlans: () => setUpgrade(true),
    restore: (uid, way) => {
      const at = list?.findIndex((p) => p.profile.uid === uid) ?? -1;
      if (at < 0) return false;
      progress.set(0);
      setPhotoIndex(0);
      setCommand(undefined);
      setReturning(way);
      setIndex(at);
      return true;
    },
  });

  const pick = list?.[index];
  const seen = (total ?? 0) - (list?.length ?? 0);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/matches'));

  const onSwiped = (direction: SwipeDirection) => {
    if (!pick) return;
    const action = direction === 'right' ? 'like' : direction === 'left' ? 'pass' : 'star';
    if (action !== 'pass' && !canLike(me)) {
      // No photo yet: kept on the phone and sent once a photo is added (same as Home).
      holdLike(me.uid, { to: pick.profile.uid, action }).catch(() => undefined);
      rw.clear();
    } else {
      const extras = action === 'like' && note.current ? { note: note.current } : undefined;
      const sent = backend.swipe(me.uid, pick.profile.uid, action, extras).catch(() => undefined);
      const who = { uid: pick.profile.uid, name: pick.profile.name, way: direction, sent };
      rw.record(who, action === 'pass');
    }
    note.current = undefined;
    progress.set(0);
    setPhotoIndex(0);
    setCommand(undefined);
    setReturning(undefined);
    setIndex((i) => i + 1);
  };
  const go = (direction: SwipeDirection) => setCommand((c) => ({ direction, n: (c?.n ?? 0) + 1 }));
  const onAction = (action: ProfileAction) => {
    if (swipesLeft === 0) return setUpgrade(true);
    if (action === 'like') go('right');
    else if (action === 'pass') go('left');
    else if (action === 'star') {
      if (starsLeft === 0) return setUpgrade(true);
      go('up');
    }
  };

  let body: React.ReactNode;
  if (!list) body = null;
  else if (!pick) {
    body = (
      <View style={{ marginTop: s(120), alignItems: 'center', gap: s(10) }}>
        <KitText style={{ fontFamily: fonts.semiBold, fontSize: s(18), color: colors.white }}>
          That’s today’s picks
        </KitText>
        <KitText
          style={{
            fontFamily: fonts.regular,
            fontSize: s(14),
            lineHeight: s(21),
            color: colors.muted,
            textAlign: 'center',
          }}
        >
          {`New picks in ${untilMidnight(now)}. Everyone else is still on Home.`}
        </KitText>
        <View style={{ alignSelf: 'stretch', marginTop: s(12) }}>
          <GlassButton label="Back to Matches" onPress={back} />
        </View>
      </View>
    );
  } else if (swipesLeft === 0) {
    body = (
      <View style={{ marginTop: s(120), alignItems: 'center', gap: s(10) }}>
        <KitText style={{ fontFamily: fonts.semiBold, fontSize: s(18), color: colors.white }}>
          That’s today’s swipes
        </KitText>
        <KitText
          style={{
            fontFamily: fonts.regular,
            fontSize: s(14),
            color: colors.muted,
            textAlign: 'center',
          }}
        >
          {`Your picks wait here. More swipes in ${untilMidnight(now)}.`}
        </KitText>
        <View style={{ alignSelf: 'stretch', marginTop: s(12) }}>
          <GradientButton label="See plans" onPress={() => setUpgrade(true)} />
        </View>
      </View>
    );
  } else {
    body = (
      <>
        <View style={{ marginTop: s(16) }}>
          {/* Shrinks evenly on short phones so the buttons and Why you two stay on screen. */}
          <FitCard reserved={insets.top + s(16) + s(44) + s(16) + s(64) + insets.bottom + s(32)}>
            <SwipeCard
              key={pick.profile.uid}
              profile={pick.profile}
              isTop
              photoIndex={photoIndex}
              onPhotoChange={setPhotoIndex}
              command={command}
              onAction={onAction}
              onLongAction={(a) => {
                if (a === 'pass') return rw.hold();
                if (a !== 'like') return;
                if (!canLike(me)) return router.push('/my-profile/edit');
                setNoteSheet(true);
              }}
              onSwiped={onSwiped}
              returning={returning}
              progress={progress}
            />
            {rw.overlay}
          </FitCard>
        </View>
        {pick.reasons.length ? (
          <View
            style={{
              marginTop: s(14),
              borderRadius: s(18),
              borderWidth: 1,
              borderColor: g.line,
              backgroundColor: g.fill,
              paddingHorizontal: s(14),
              paddingVertical: s(10),
              flexDirection: 'row',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: s(8),
            }}
          >
            <KitText style={{ fontFamily: fonts.regular, fontSize: s(12), color: colors.muted }}>
              Why you two
            </KitText>
            {pick.reasons.map((r) => (
              <Tag key={r} label={r} />
            ))}
          </View>
        ) : null}
      </>
    );
  }

  return (
    <>
      <GlassScreen
        title="Today’s picks"
        right={pick && total ? `${seen + index + 1}/${total}` : undefined}
      >
        {body}
      </GlassScreen>
      <NoteSheet
        person={pick?.profile}
        visible={noteSheet}
        notesLeft={notesLeft}
        perDay={settings.limits[plan].notesPerDay ?? 0}
        now={now}
        onSend={(text) => {
          note.current = text;
          setNoteSheet(false);
          go('right');
        }}
        onUpgrade={() => {
          setNoteSheet(false);
          setTimeout(() => setUpgrade(true), 350);
        }}
        onClose={() => setNoteSheet(false)}
      />
      {rw.sheet}
      <UpgradeSheet me={me} visible={upgrade} onClose={() => setUpgrade(false)} />
    </>
  );
}
