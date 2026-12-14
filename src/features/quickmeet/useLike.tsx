import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { GradientView, KitText } from '@/components/kit';
import { UpgradeSheet, useAllowance } from '@/features/billing';
import {
  backend,
  canLike,
  PLAN_INFO,
  type QuickMeetPerson,
  type QuickMeetPlan,
  type UserProfile,
} from '@/features/data';
import { GradientButton, Sheet } from '@/features/foryou/parts';
import { fonts, gradients, useColors, useKitScale } from '@/theme';

import { heartLineSvg } from './icons';

/**
 * A like in Quick Meet is a normal Reyva like marked with the plan. It never opens a chat by
 * itself: chat starts only after both people like each other (Reehan approved, 2026-12-14).
 * Likes count toward the plan's daily swipes, like Home.
 */
export function useQuickMeetLike(me: UserProfile, onSent?: () => void) {
  const router = useRouter();
  const { swipesLeft } = useAllowance(me.uid);
  const [sent, setSent] = useState<{ person: QuickMeetPerson; plan: QuickMeetPlan } | null>(null);
  const [upgrade, setUpgrade] = useState(false);
  const [liked, setLiked] = useState<Set<string>>(new Set());

  // They had already liked me: the like back is a match.
  const waiting = useRef<string | null>(null);
  useEffect(
    () =>
      backend.onMatches(me.uid, (matches) => {
        const uid = waiting.current;
        const m = uid ? matches.find((x) => x.users.includes(uid)) : undefined;
        if (m) {
          waiting.current = null;
          setSent(null);
          router.push(`/match/${m.id}`);
        }
      }),
    [me.uid, router],
  );

  const like = (person: QuickMeetPerson, plan: QuickMeetPlan, note?: string) => {
    if (swipesLeft === 0) return setUpgrade(true);
    if (!canLike(me)) return router.push('/my-profile/edit');
    waiting.current = person.uid;
    setLiked((l) => new Set(l).add(person.uid));
    backend
      .swipe(me.uid, person.uid, 'like', { quickMeet: plan, ...(note ? { note } : null) })
      .catch(() => undefined);
    setSent({ person, plan });
  };
  const pass = (person: QuickMeetPerson) => {
    if (swipesLeft === 0) return setUpgrade(true);
    setLiked((l) => new Set(l).add(person.uid));
    backend.swipe(me.uid, person.uid, 'pass').catch(() => undefined);
  };

  const sheets = (
    <>
      <LikeSentSheet
        sent={sent}
        onClose={() => {
          setSent(null);
          onSent?.();
        }}
      />
      <UpgradeSheet me={me} visible={upgrade} onClose={() => setUpgrade(false)} />
    </>
  );
  return { like, pass, liked, sheets, openUpgrade: () => setUpgrade(true) };
}

function LikeSentSheet({
  sent,
  onClose,
}: {
  sent: { person: QuickMeetPerson; plan: QuickMeetPlan } | null;
  onClose: () => void;
}) {
  const s = useKitScale();
  const colors = useColors();
  return (
    <Sheet visible={!!sent} onClose={onClose}>
      <View style={{ alignItems: 'center', gap: s(10) }}>
        <GradientView
          gradient={gradients.tagline}
          style={{
            width: s(60),
            height: s(60),
            borderRadius: s(30),
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: `0px ${s(8)}px ${s(28)}px 0px #FF2B9D66`,
          }}
        >
          {/* A View: GradientView's fill paints over bare SVG children. */}
          <View>
            <SvgXml xml={heartLineSvg('#FFFFFF')} width={s(26)} height={s(26)} />
          </View>
        </GradientView>
        <KitText style={{ fontFamily: fonts.bold, fontSize: s(22), color: colors.white }}>
          Like sent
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
          {sent
            ? `${sent.person.name} sees you first in ${PLAN_INFO[sent.plan].name}. If they like you back before their plan ends, you match and can chat.`
            : ''}
        </KitText>
        <View style={{ alignSelf: 'stretch', marginTop: s(8) }}>
          <GradientButton label="Keep browsing" onPress={onClose} />
        </View>
      </View>
    </Sheet>
  );
}
