import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { KitText, TabBar } from '@/components/kit';
import { useNow } from '@/features/billing/store';
import { useTabNav } from '@/features/chat/parts';
import {
  byPlan,
  endsLabel,
  isLive,
  PLAN_INFO,
  QUICK_MEET_PLANS,
  WHEN_LABEL,
  type QuickMeetPerson,
  type QuickMeetPlan,
  type QuickMeetWhen,
  type UserProfile,
} from '@/features/data';
import { Faces, GlassScreen, useGlass } from '@/features/foryou/parts';
import { fonts, useColors, useKitScale } from '@/theme';

import { useQuickMeetPeople } from './hooks';
import { Orb } from './icons';
import { JoinSheet } from './JoinSheet';
import { WhenSwitch } from './WhenSwitch';

/** Before 5 pm Maldives time the landing opens on Today, after it on Tonight. */
export const defaultWhen = (now: number): QuickMeetWhen =>
  new Date(now + 5 * 3_600_000).getUTCHours() < 17 ? 'today' : 'tonight';

/** People for a when-filter (exact match: Today, Tonight or Weekend). */
export const forWhen = (people: QuickMeetPerson[], when: QuickMeetWhen) =>
  people.filter((p) => p.quickMeet.when === when);

/**
 * Quick Meet (approved Frosted glass, 2026-12-14): four glass tiles, each with its colour light,
 * glowing icon, faces and a live count; a Today / Tonight / Weekend switch; and Your plan.
 */
export function QuickMeetScreen({ me }: { me: UserProfile }) {
  const s = useKitScale();
  const colors = useColors();
  const g = useGlass();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const onTab = useTabNav();
  const { people } = useQuickMeetPeople(me);
  const [when, setWhen] = useState<QuickMeetWhen>(() => defaultWhen(Date.now()));
  const [join, setJoin] = useState(false);
  const groups = useMemo(() => byPlan(forWhen(people ?? [], when)), [people, when]);
  const now = useNow();
  const mine = isLive(me.quickMeet, now) ? me.quickMeet : null;

  return (
    <>
      <GlassScreen
        big
        title="Quick Meet"
        subtitle="Meet someone soon. You still show on Home."
        footer={
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
            <TabBar active="home" onPress={onTab} />
          </View>
        }
      >
        <View style={{ marginTop: s(18) }}>
          <WhenSwitch value={when} onChange={setWhen} />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: s(12), marginTop: s(16) }}>
          {QUICK_MEET_PLANS.map((p) => (
            <PlanTile
              key={p}
              plan={p}
              people={groups[p]}
              onPress={() => router.push(`/quick-meet/${p}?when=${when}`)}
            />
          ))}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Your plan"
          onPress={() => setJoin(true)}
          style={({ pressed }) => ({
            marginTop: s(16),
            height: s(56),
            borderRadius: s(20),
            borderWidth: 1,
            borderColor: mine ? `${PLAN_INFO[mine.plan].color}99` : g.line,
            backgroundColor: g.fill,
            paddingHorizontal: s(16),
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            opacity: pressed ? 0.85 : 1,
          })}
        >
          <KitText style={{ fontFamily: fonts.medium, fontSize: s(14), color: colors.white }}>
            {'Your plan · '}
            <KitText style={{ color: mine ? PLAN_INFO[mine.plan].color : colors.muted }}>
              {mine
                ? `${PLAN_INFO[mine.plan].name} · ${WHEN_LABEL[mine.when].toLowerCase()}`
                : 'off'}
            </KitText>
          </KitText>
          <KitText style={{ fontFamily: fonts.semiBold, fontSize: s(14), color: colors.white }}>
            {mine ? 'Edit ›' : 'Set ›'}
          </KitText>
        </Pressable>
        {mine ? (
          <KitText
            style={{
              marginTop: s(8),
              fontFamily: fonts.regular,
              fontSize: s(12),
              color: colors.muted,
              textAlign: 'center',
            }}
          >
            {`Ends by itself ${endsLabel(mine, now)}`}
          </KitText>
        ) : null}
        {/* Room for the tab bar. */}
        <View style={{ height: insets.bottom + s(80) }} />
      </GlassScreen>
      <JoinSheet me={me} visible={join} onClose={() => setJoin(false)} />
    </>
  );
}

function PlanTile({
  plan,
  people,
  onPress,
}: {
  plan: QuickMeetPlan;
  people: QuickMeetPerson[];
  onPress: () => void;
}) {
  const s = useKitScale();
  const colors = useColors();
  const g = useGlass();
  const info = PLAN_INFO[plan];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${info.name}, ${people.length} nearby`}
      onPress={onPress}
      style={({ pressed }) => ({
        width: '48%',
        flexGrow: 1,
        height: s(178),
        borderRadius: s(28),
        borderWidth: 1,
        borderColor: g.line,
        backgroundColor: g.fill,
        overflow: 'hidden',
        padding: s(16),
        justifyContent: 'space-between',
        opacity: pressed ? 0.85 : 1,
      })}
    >
      {/* The tile's own colour light, top right. */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: -s(60),
          right: -s(60),
          width: s(160),
          height: s(160),
          borderRadius: s(80),
          backgroundColor: info.color,
          opacity: 0.16,
          boxShadow: `0px 0px ${s(50)}px ${s(20)}px ${info.color}40`,
        }}
      />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Orb plan={plan} />
        <Faces
          photos={people.slice(0, 3).map((p) => p.photos[0])}
          size={22}
          ring={g.light ? '#FFFFFF' : '#1F1729'}
        />
      </View>
      <View>
        <KitText style={{ fontFamily: fonts.semiBold, fontSize: s(16), color: colors.white }}>
          {info.name}
        </KitText>
        <KitText style={{ fontFamily: fonts.regular, fontSize: s(11), color: colors.muted }}>
          {info.line}
        </KitText>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: s(5), marginTop: s(6) }}>
          <View
            style={{
              width: s(6),
              height: s(6),
              borderRadius: s(3),
              backgroundColor: people.length ? '#22D39A' : colors.muted,
              boxShadow: people.length ? `0px 0px ${s(8)}px 0px #22D39A` : undefined,
            }}
          />
          <KitText style={{ fontFamily: fonts.regular, fontSize: s(11), color: colors.white }}>
            {people.length ? `${people.length} nearby` : 'No one yet'}
          </KitText>
        </View>
      </View>
    </Pressable>
  );
}
