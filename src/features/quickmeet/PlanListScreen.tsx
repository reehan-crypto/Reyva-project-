import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { KitText } from '@/components/kit';
import {
  endsLabel,
  PLAN_INFO,
  WHEN_LABEL,
  type QuickMeetPlan,
  type QuickMeetWhen,
  type UserProfile,
} from '@/features/data';
import { Face, Glass, GlassScreen, useGlass } from '@/features/foryou/parts';
import { useNow } from '@/features/billing/store';
import { NameTick } from '@/features/verify/VerifiedTick';
import { fonts, useColors, useKitScale } from '@/theme';

import { useQuickMeetPeople } from './hooks';
import { heartLineSvg, Orb } from './icons';
import { forWhen } from './QuickMeetScreen';
import { useQuickMeetLike } from './useLike';

/**
 * One category: only people who picked it (and `when`, if given). A face, name, time and area per
 * row (never distance). People who like you come first; Advanced and Professional see the pink
 * "Likes you" label.
 */
export function PlanListScreen({
  me,
  plan,
  when,
}: {
  me: UserProfile;
  plan: QuickMeetPlan;
  when?: QuickMeetWhen;
}) {
  const s = useKitScale();
  const colors = useColors();
  const g = useGlass();
  const router = useRouter();
  const { people } = useQuickMeetPeople(me);
  const { like, liked, sheets } = useQuickMeetLike(me);
  const list = useMemo(() => {
    const mine = (people ?? []).filter((p) => p.quickMeet.plan === plan && !liked.has(p.uid));
    return when ? forWhen(mine, when) : mine;
  }, [people, plan, when, liked]);
  const info = PLAN_INFO[plan];
  const now = useNow();

  return (
    <>
      <GlassScreen
        big
        icon={<Orb plan={plan} size={44} />}
        title={info.name}
        subtitle={
          people
            ? `${list.length === 1 ? '1 person' : `${list.length} people`}${when ? ` · ${WHEN_LABEL[when].toLowerCase()}` : ''}`
            : ' '
        }
      >
        {people && !list.length ? (
          <KitText
            style={{
              marginTop: s(80),
              textAlign: 'center',
              fontFamily: fonts.regular,
              fontSize: s(14),
              lineHeight: s(21),
              color: colors.muted,
            }}
          >
            {`No one in ${info.name} right now. Set your plan and people who pick it later will see you.`}
          </KitText>
        ) : null}
        {list.length ? (
          <Glass style={{ marginTop: s(18), paddingHorizontal: s(12) }}>
            {list.map((p, i) => (
              <Pressable
                key={p.uid}
                accessibilityRole="button"
                accessibilityLabel={`${p.name}, ${p.age}${p.likesYou ? ', likes you' : ''}`}
                onPress={() => router.push(`/quick-meet/person/${p.uid}?plan=${plan}`)}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: s(12),
                  paddingVertical: s(10),
                  borderTopWidth: i ? 1 : 0,
                  borderColor: g.divider,
                  opacity: pressed ? 0.8 : 1,
                })}
              >
                <Face photo={p.photos[0]} size={46} />
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: s(8) }}>
                    <NameTick verified={p.verified} size={s(14)} gap={s(4)}>
                      <KitText
                        numberOfLines={1}
                        style={{ fontFamily: fonts.semiBold, fontSize: s(15), color: colors.white }}
                      >
                        {`${p.name}, ${p.age}`}
                      </KitText>
                    </NameTick>
                    {p.likesYou ? <LikesYouLabel /> : null}
                  </View>
                  <KitText
                    numberOfLines={1}
                    style={{ fontFamily: fonts.regular, fontSize: s(12), color: colors.muted }}
                  >
                    {`${WHEN_LABEL[p.quickMeet.when]} · ${endsLabel(p.quickMeet, now)}${p.location?.place ? ` · ${p.location.place} area` : ''}`}
                  </KitText>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Like ${p.name}`}
                  hitSlop={10}
                  onPress={() => like(p, plan)}
                >
                  <SvgXml xml={heartLineSvg('#FF4FA8')} width={s(22)} height={s(22)} />
                </Pressable>
              </Pressable>
            ))}
          </Glass>
        ) : null}
      </GlassScreen>
      {sheets}
    </>
  );
}

export function LikesYouLabel() {
  const s = useKitScale();
  return (
    <View
      style={{
        paddingHorizontal: s(8),
        height: s(20),
        borderRadius: s(10),
        backgroundColor: '#FF2B9D',
        justifyContent: 'center',
      }}
    >
      <KitText style={{ fontFamily: fonts.semiBold, fontSize: s(10), color: '#FFFFFF' }}>
        Likes you
      </KitText>
    </View>
  );
}
