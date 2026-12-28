import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { KitText } from '@/components/kit';
import { useNow } from '@/features/billing/store';
import { PLAN_INFO, type QuickMeetPlan, type UserProfile } from '@/features/data';
import { Glass } from '@/features/foryou/parts';
import { Orb, PlanIcon } from '@/features/quickmeet/icons';
import { fonts, useColors, useKitScale } from '@/theme';

import { endTime, planEndedToShow } from './planEndedRules';

export { planEndedFor } from './planEndedRules';

const key = (uid: string) => `reyva.planEnded.${uid}`;

/** The glass card at the top of Chat once a Quick Meet plan has ended. */
export function PlanEndedCard({ me }: { me: UserProfile }) {
  const s = useKitScale();
  const colors = useColors();
  const router = useRouter();
  const now = useNow();
  // undefined while the phone looks up whether this plan's card was closed.
  const [dismissed, setDismissed] = useState<number | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(key(me.uid))
      .catch(() => null)
      .then((v) => live && setDismissed(v ? Number(v) : null));
    return () => {
      live = false;
    };
  }, [me.uid]);
  const q = me.quickMeet;
  if (dismissed === undefined || !q || !planEndedToShow(me, now, dismissed)) return null;
  const close = () => {
    setDismissed(q.until);
    AsyncStorage.setItem(key(me.uid), String(q.until)).catch(() => {});
  };
  const name = PLAN_INFO[q.plan].name;
  return (
    <Glass style={{ marginTop: s(12), padding: s(14) }}>
      <View style={{ flexDirection: 'row', gap: s(12), alignItems: 'flex-start' }}>
        <Orb plan={q.plan} size={40} />
        <View style={{ flex: 1 }}>
          <KitText style={{ fontFamily: fonts.semiBold, fontSize: s(15), color: colors.white }}>
            {`Your ${name} plan ended`}
          </KitText>
          <KitText
            style={{
              fontFamily: fonts.regular,
              fontSize: s(13),
              lineHeight: s(19),
              marginTop: s(2),
              color: colors.muted,
            }}
          >
            {`You left Quick Meet at ${endTime(q.until)}. Your matches and chats stay.`}
          </KitText>
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push('/quick-meet')}
            style={{ marginTop: s(8), alignSelf: 'flex-start' }}
          >
            <KitText style={{ fontFamily: fonts.semiBold, fontSize: s(13), color: colors.pink }}>
              Start a new plan ›
            </KitText>
          </Pressable>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={s(10)}
          onPress={close}
        >
          <KitText style={{ fontSize: s(16), color: colors.muted }}>✕</KitText>
        </Pressable>
      </View>
    </Glass>
  );
}

/** "Plan ended · chat stays" under the name of a Quick Meet chat, in the plan's colour. */
export function PlanEndedTag({ plan }: { plan: QuickMeetPlan }) {
  const s = useKitScale();
  const colors = useColors();
  const c = PLAN_INFO[plan].color;
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: s(5),
        marginVertical: s(2),
        paddingVertical: s(3),
        paddingHorizontal: s(9),
        borderRadius: 999,
        backgroundColor: `${c}22`,
        borderWidth: 1,
        borderColor: `${c}77`,
      }}
    >
      <PlanIcon plan={plan} size={s(12)} color={c} width={2} />
      <KitText style={{ fontFamily: fonts.semiBold, fontSize: s(11), color: colors.white }}>
        Plan ended · chat stays
      </KitText>
    </View>
  );
}
