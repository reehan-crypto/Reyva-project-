import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { KitText } from '@/components/kit';
import { FEATURES } from '@/features/billing/plans';
import type { PlanId } from '@/features/billing/types';
import { backend, type UserProfile } from '@/features/data';
import { GradientButton, Sheet, useGlass } from '@/features/foryou/parts';
import { fonts, useColors, useKitScale } from '@/theme';

import type { SwipeDirection } from './SwipeCard';

/**
 * Rewind, option A+ (Reehan, 2026-12-28): hold ✕ on Home brings back the last person swiped.
 * A short tip teaches it after the first 3 passes, then never shows again.
 */
export const REWIND_TIPS = 3;
const TIP_MS = 4000;
const tipKey = (uid: string) => `reyva.rewindTip.${uid}`;

/** How many times the tip has shown on this phone for this person. */
export async function tipsShown(uid: string) {
  const n = Number(await AsyncStorage.getItem(tipKey(uid)).catch(() => null));
  return Number.isFinite(n) ? n : 0;
}

/**
 * After a pass: whether to show the tip now (and counts it). Only the first 3 passes do; once
 * the person has rewound, it never shows again either.
 */
export async function takeTip(uid: string) {
  const n = await tipsShown(uid);
  if (n >= REWIND_TIPS) return false;
  await AsyncStorage.setItem(tipKey(uid), String(n + 1)).catch(() => {});
  return true;
}

/** They found it: no more tips. */
export async function stopTips(uid: string) {
  await AsyncStorage.setItem(tipKey(uid), String(REWIND_TIPS)).catch(() => {});
}

/** "Passed by mistake? Hold ✕ to bring {name} back." Above the tray, pointing at ✕. */
export function RewindTip({ name, onClose }: { name: string; onClose: () => void }) {
  const s = useKitScale();
  const colors = useColors();
  const g = useGlass();
  useEffect(() => {
    const t = setTimeout(onClose, TIP_MS);
    return () => clearTimeout(t);
  }, [onClose]);
  const bg = g.light ? '#FFFFFFF2' : '#1D1528F2';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Passed by mistake? Hold the cross to bring ${name} back. Close tip`}
      onPress={onClose}
      style={{
        position: 'absolute',
        left: s(14),
        right: s(60),
        // Just above the tray (s(19) from the bottom, s(62) tall).
        bottom: s(19) + s(62) + s(14),
        borderRadius: s(16),
        paddingVertical: s(10),
        paddingHorizontal: s(12),
        backgroundColor: bg,
        borderWidth: 1,
        borderColor: g.line,
      }}
    >
      <KitText style={{ fontFamily: fonts.semiBold, fontSize: s(12), color: colors.white }}>
        Passed by mistake?
      </KitText>
      <KitText
        style={{
          fontFamily: fonts.regular,
          fontSize: s(12),
          lineHeight: s(17),
          color: colors.muted,
        }}
      >
        {`Hold ✕ to bring ${name} back.`}
      </KitText>
      <View
        style={{
          position: 'absolute',
          // Points at ✕ (its centre is s(40) from the card's left).
          left: s(19),
          bottom: -s(7),
          width: s(14),
          height: s(14),
          backgroundColor: bg,
          borderRightWidth: 1,
          borderBottomWidth: 1,
          borderColor: g.line,
          transform: [{ rotate: '45deg' }],
        }}
      />
    </Pressable>
  );
}

/** "↺ {name} is back" (or why not), for 2 seconds, over the top of the card. */
export function BackNote({ text, onDone }: { text: string; onDone: () => void }) {
  const s = useKitScale();
  const colors = useColors();
  const g = useGlass();
  useEffect(() => {
    const t = setTimeout(onDone, 2000);
    return () => clearTimeout(t);
  }, [onDone]);
  return (
    <View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={{
        position: 'absolute',
        top: s(16),
        alignSelf: 'center',
        borderRadius: 999,
        paddingVertical: s(8),
        paddingHorizontal: s(16),
        backgroundColor: g.light ? '#FFFFFFEE' : '#1D1528EE',
        borderWidth: 1,
        borderColor: g.line,
      }}
    >
      <KitText style={{ fontFamily: fonts.medium, fontSize: s(13), color: colors.white }}>
        {text}
      </KitText>
    </View>
  );
}

/** Free: "Rewind comes with Standard", then See plans opens the One sheet. */
export function RewindSheet({
  visible,
  onClose,
  onPlans,
}: {
  visible: boolean;
  onClose: () => void;
  onPlans: () => void;
}) {
  const s = useKitScale();
  const colors = useColors();
  return (
    <Sheet visible={visible} onClose={onClose}>
      <KitText style={{ textAlign: 'center', fontSize: s(30), color: colors.white }}>↺</KitText>
      <KitText
        style={{
          fontFamily: fonts.semiBold,
          fontSize: s(20),
          textAlign: 'center',
          marginTop: s(6),
          color: colors.white,
        }}
      >
        Rewind comes with Standard
      </KitText>
      <KitText
        style={{
          fontFamily: fonts.regular,
          fontSize: s(13),
          lineHeight: s(19),
          textAlign: 'center',
          marginTop: s(6),
          marginBottom: s(16),
          color: colors.muted,
        }}
      >
        Bring back the last person you swiped. Hold ✕ on Home any time.
      </KitText>
      <GradientButton label="See plans" onPress={onPlans} />
    </Sheet>
  );
}

type Last = { uid: string; name: string; way: SwipeDirection; sent: Promise<unknown> };

/**
 * Rewind for a card stack (Home, Today's picks). `record` after each saved swipe, `clear` when
 * the stack moves on without one (hide, report, a held like, a reload), `hold` on hold ✕.
 * `restore` puts the card back and says whether it could. Render `overlay` inside the card's
 * box and `sheet` anywhere.
 */
export function useRewind({
  me,
  plan,
  restore,
  onPlans,
}: {
  me: UserProfile;
  plan: PlanId;
  restore: (uid: string, way: SwipeDirection) => boolean;
  onPlans: () => void;
}) {
  const last = useRef<Last>(null);
  const [tip, setTip] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const closeTip = useCallback(() => setTip(null), []);
  const closeNote = useCallback(() => setNote(null), []);

  const record = (l: Last, pass: boolean) => {
    // First names, as on the card's tip in the approved design ("bring Putri back").
    l = { ...l, name: l.name.split(' ')[0] };
    last.current = l;
    setTip(null);
    // The first few passes teach it.
    if (pass)
      takeTip(me.uid).then(
        (show) => show && setTip(l.name),
        () => undefined,
      );
  };
  const clear = useCallback(() => {
    last.current = null;
    setTip(null);
  }, []);
  const hold = () => {
    if (!FEATURES[plan].rewind) return setSheet(true);
    const l = last.current;
    if (!l) return setNote('Nothing to rewind yet');
    last.current = null;
    setTip(null);
    stopTips(me.uid).catch(() => undefined);
    l.sent
      .then(() => backend.rewind(me.uid, l.uid))
      .then(() => setNote(restore(l.uid, l.way) ? `↺ ${l.name} is back` : null))
      .catch((e: unknown) =>
        setNote(e instanceof Error && e.message ? e.message : "Couldn't rewind that one"),
      );
  };

  return {
    record,
    clear,
    hold,
    overlay: (
      <>
        {tip ? <RewindTip name={tip} onClose={closeTip} /> : null}
        {note ? <BackNote text={note} onDone={closeNote} /> : null}
      </>
    ),
    sheet: (
      <RewindSheet
        visible={sheet}
        onClose={() => setSheet(false)}
        onPlans={() => {
          setSheet(false);
          // Let this sheet slide away first (iOS shows one modal at a time).
          setTimeout(onPlans, 350);
        }}
      />
    ),
  };
}
