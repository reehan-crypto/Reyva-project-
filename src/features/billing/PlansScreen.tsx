import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { KitText } from '@/components/kit';
import { PrimaryButton } from '@/features/auth/parts';
import { Hint, Label, SettingsFrame } from '@/features/setup';
import { fonts, useColors, useKitScale, useTheme } from '@/theme';

import type { UserProfile } from '@/features/data';

import { GlassCard, Glows } from './glass';
import { Card, Perk, Pill } from './parts';
import { formatPrice, isUpgrade, longDate } from './plans';
import { usePlans, useStorePrices } from './store';
import { UpgradeSheet } from './UpgradeSheet';
import { STORE_SOURCES, type PaidPlanId, type Plan } from './types';

const stars = (n: number) => (n === 1 ? '1 Super Like' : `${n} Super Likes`);
const SUMMARY: Record<PaidPlanId, (p: Plan) => string> = {
  standard: (p) =>
    `${p.limits.swipesPerDay === null ? 'Unlimited swipes' : `${p.limits.swipesPerDay} swipes`} · ${stars(p.limits.superLikesPerDay)}`,
  advanced: (p) => `See who likes you · ${stars(p.limits.superLikesPerDay)}`,
  professional: (p) => `Priority profile · ${stars(p.limits.superLikesPerDay)}`,
};

/**
 * Plans ("Frosted glass", Reehan 2026-12-14): a glass list you tick, the perks of the ticked
 * plan, and Continue, which opens the One sheet on that plan for the App Store / Google Play.
 */
export function PlansScreen({ me }: { me: UserProfile }) {
  const s = useKitScale();
  const [open, setOpen] = useState<PaidPlanId | null>(null);
  const { settings, sub, mine, plans } = usePlans(me.uid);
  const storePrices = useStorePrices(settings);
  const paidPlans = plans.filter((p) => p.id !== 'free');
  const [picked, setPicked] = useState<PaidPlanId | null>(null);
  const chosen: PaidPlanId =
    picked ?? (mine === 'free' || mine === 'standard' ? 'advanced' : 'professional');
  const plan = paidPlans.find((p) => p.id === chosen)!;
  // Bought outside the app: change plans once that month is over (no second subscription).
  const elsewhere = !!sub && mine !== 'free' && !STORE_SOURCES.includes(sub.source);
  const price = (id: PaidPlanId) => storePrices[id] ?? formatPrice(settings.prices[id].USD, 'USD');

  return (
    <SettingsFrame title="Choose your plan">
      <Hint>
        Matching and messaging are free on every plan. Upgrade for more swipes and extras.
      </Hint>
      <View accessibilityRole="radiogroup" style={{ marginTop: s(18), gap: s(12) }}>
        <Glows strength={0.7} />
        {paidPlans.map((p) => (
          <PlanRow
            key={p.id}
            plan={p}
            summary={SUMMARY[p.id as PaidPlanId](p)}
            price={price(p.id as PaidPlanId)}
            on={p.id === chosen}
            current={p.id === mine}
            popular={p.id === 'advanced'}
            onPress={() => setPicked(p.id as PaidPlanId)}
          />
        ))}
      </View>
      <Label>{`With ${plan.name}`}</Label>
      <Card style={{ gap: s(10) }}>
        {plan.perks.map((p) => (
          <Perk key={p} text={p} />
        ))}
      </Card>
      <View style={{ marginTop: s(20) }}>
        <PrimaryButton
          label={
            chosen === mine
              ? `You’re on ${plan.name}`
              : `${isUpgrade(mine, chosen) ? 'Continue' : 'Switch'} with ${plan.name}`
          }
          disabled={chosen === mine || elsewhere}
          onPress={() => setOpen(chosen)}
        />
      </View>
      {elsewhere ? (
        <Hint>{`You can change plans after your current plan ends on ${longDate(sub!.periodEnd)}.`}</Hint>
      ) : null}
      <Hint>
        Monthly, renews until you cancel. Cancel anytime; your plan stays until the end of the month
        you paid for.
      </Hint>
      <UpgradeSheet
        key={open ?? 'closed'}
        me={me}
        visible={open !== null}
        initialPlan={open ?? undefined}
        onClose={() => setOpen(null)}
      />
    </SettingsFrame>
  );
}

function PlanRow({
  plan,
  summary,
  price,
  on,
  current,
  popular,
  onPress,
}: {
  plan: Plan;
  summary: string;
  price: string;
  on: boolean;
  current: boolean;
  popular: boolean;
  onPress: () => void;
}) {
  const s = useKitScale();
  const colors = useColors();
  const { scheme } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={`${plan.name}, ${price} a month${current ? ', your plan' : ''}`}
      onPress={onPress}
    >
      <GlassCard selected={on} style={{ padding: s(16), borderRadius: s(24) }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: s(12) }}>
          <View style={{ flex: 1, gap: s(2) }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: s(6) }}>
              <KitText style={{ fontFamily: fonts.semiBold, fontSize: s(16), color: colors.white }}>
                {plan.name}
              </KitText>
              {current ? (
                <Pill label="Your plan" />
              ) : popular ? (
                <Pill tone="brand" label="Popular" />
              ) : null}
            </View>
            <KitText style={{ fontFamily: fonts.regular, fontSize: s(12), color: colors.muted }}>
              {summary}
            </KitText>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <KitText
              style={{
                fontFamily: fonts.bold,
                fontSize: s(16),
                color: on ? (scheme === 'light' ? colors.violet : '#FF9ACD') : colors.white,
              }}
            >
              {price}
            </KitText>
            <KitText style={{ fontFamily: fonts.regular, fontSize: s(11), color: colors.muted }}>
              / month
            </KitText>
          </View>
          <View
            style={{
              width: s(22),
              height: s(22),
              borderRadius: s(11),
              borderWidth: on ? s(6) : 2,
              borderColor: on ? colors.pink : colors.border,
            }}
          />
        </View>
      </GlassCard>
    </Pressable>
  );
}
