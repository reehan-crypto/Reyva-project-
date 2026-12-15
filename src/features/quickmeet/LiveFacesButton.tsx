import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';

import { GradientView, KitText } from '@/components/kit';
import {
  byPlan,
  PLAN_INFO,
  QUICK_MEET_PLANS,
  type QuickMeetPlan,
  type UserProfile,
} from '@/features/data';
import { Faces } from '@/features/foryou/parts';
import { fonts, useColors, useKitScale, useTheme } from '@/theme';

import { useQuickMeetPeople, useReduceMotion } from './hooks';
import { PlanIcon } from './icons';

const EVERY = 3000; // ms per category
const ROUNDS = 3; // then it rests on the busiest category

/**
 * The Live faces button on Home (Reehan picked version 3, 2026-12-14): three faces of people in
 * one Quick Meet category and a line like "17 up for coffee", rolling to the next category every
 * 3 seconds. It stops after a few rounds, stays still with Reduce motion and skips empty
 * categories. Tapping always opens the Quick Meet page with all four categories (Reehan).
 */
export function LiveFacesButton({ me }: { me: UserProfile }) {
  const s = useKitScale();
  const colors = useColors();
  const light = useTheme().scheme === 'light';
  const router = useRouter();
  const reduce = useReduceMotion();
  const { people } = useQuickMeetPeople(me);
  const groups = useMemo(() => byPlan(people ?? []), [people]);
  const live = useMemo(
    () =>
      QUICK_MEET_PLANS.filter((p) => groups[p].length).sort(
        (a, b) => groups[b].length - groups[a].length,
      ),
    [groups],
  );
  const [i, setI] = useState(0);
  const [fade] = useState(() => new Animated.Value(1));
  const steps = useRef(0);

  useEffect(() => {
    steps.current = 0;
    if (reduce || live.length < 2) return;
    const t = setInterval(() => {
      steps.current += 1;
      const last = steps.current >= ROUNDS * live.length;
      Animated.timing(fade, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => {
        setI((n) => (last ? 0 : n + 1));
        Animated.timing(fade, { toValue: 1, duration: 260, useNativeDriver: true }).start();
      });
      if (last) clearInterval(t);
    }, EVERY);
    return () => clearInterval(t);
  }, [live, reduce, fade]);

  const plan: QuickMeetPlan | undefined = live[i % Math.max(1, live.length)];
  const group = plan ? groups[plan] : [];
  const line = plan ? `${group.length} ${PLAN_INFO[plan].up}` : 'Quick Meet';
  const shift = fade.interpolate({ inputRange: [0, 1], outputRange: [s(8), 0] });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={plan ? `Quick Meet, ${line}` : 'Quick Meet'}
      onPress={() => router.push('/quick-meet')}
      style={({ pressed }) => ({
        opacity: pressed ? 0.85 : 1,
        borderRadius: s(20),
        boxShadow: `0px 0px ${s(18)}px 0px ${light ? '#B02CE64D' : '#B02CE680'}`,
      })}
    >
      <GradientView
        gradient={{
          angle: 90,
          stops: [
            { color: '#8B2CFFB3', at: 0 },
            { color: '#FF2B9DB3', at: 1 },
          ],
        }}
        style={{ borderRadius: s(20), padding: 1 }}
      >
        <View
          style={{
            height: s(38),
            borderRadius: s(19),
            paddingLeft: s(6),
            paddingRight: s(14),
            flexDirection: 'row',
            alignItems: 'center',
            gap: s(8),
            backgroundColor: light ? '#FFFFFFF2' : '#1D1528F2',
          }}
        >
          <Animated.View style={{ opacity: fade }}>
            {plan ? (
              <Faces
                photos={group.slice(0, 3).map((p) => p.photos[0])}
                size={26}
                ring={light ? '#FFFFFF' : '#1D1528'}
              />
            ) : (
              <View
                style={{
                  width: s(26),
                  height: s(26),
                  borderRadius: s(13),
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: '#8B2CFF40',
                }}
              >
                <PlanIcon plan="quick" size={s(16)} color={light ? '#8B2CFF' : '#FFFFFF'} />
              </View>
            )}
          </Animated.View>
          <Animated.View style={{ opacity: fade, transform: [{ translateY: shift }] }}>
            <KitText
              numberOfLines={1}
              style={{ fontFamily: fonts.semiBold, fontSize: s(12), color: colors.white }}
            >
              {line}
            </KitText>
          </Animated.View>
        </View>
      </GradientView>
    </Pressable>
  );
}
