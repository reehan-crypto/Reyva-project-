import { useState } from 'react';
import { View } from 'react-native';

import { GradientView, KitText } from '@/components/kit';
import { PrimaryButton } from '@/features/auth/parts';
import { Hint, SettingsFrame } from '@/features/setup';
import { fonts, gradients, useColors, useKitScale } from '@/theme';

import type { UserProfile } from '@/features/data';

import { Card, Perk, Pill } from './parts';
import { formatPrice, isUpgrade, longDate } from './plans';
import { usePlans, useStorePrices } from './store';
import { UpgradeSheet } from './UpgradeSheet';
import { STORE_SOURCES, type PaidPlanId, type Plan } from './types';

/**
 * Plans: Free, Standard, Advanced, Professional. In the apps the price is the store's own
 * (Apple and Google charge through the person's store account).
 */
export function PlansScreen({ me }: { me: UserProfile }) {
  const s = useKitScale();
  const [open, setOpen] = useState<PaidPlanId | null>(null);
  const { settings, sub, mine, plans } = usePlans(me.uid);
  const storePrices = useStorePrices(settings);
  // Bought outside the app: change plans once that month is over (no second subscription).
  const elsewhere = !!sub && mine !== 'free' && !STORE_SOURCES.includes(sub.source);
  const price = (id: PaidPlanId) =>
    `${storePrices[id] ?? formatPrice(settings.prices[id].USD, 'USD')} / month`;

  return (
    <SettingsFrame title="Choose your plan">
      <Hint>
        Matching and messaging are free on every plan. Upgrade for more swipes and extras.
      </Hint>
      {elsewhere ? (
        <Hint>{`You can change plans after your current plan ends on ${longDate(sub!.periodEnd)}.`}</Hint>
      ) : null}
      <View style={{ gap: s(14), marginTop: s(18) }}>
        {plans.map((p) => (
          <PlanCard
            key={p.id}
            plan={p}
            price={p.id === 'free' ? `${formatPrice(0, 'USD')} / month` : price(p.id as PaidPlanId)}
            current={p.id === mine}
            popular={p.id === 'advanced'}
            action={
              p.id === mine || p.id === 'free' || elsewhere
                ? null
                : isUpgrade(mine, p.id)
                  ? `Upgrade to ${p.name}`
                  : `Switch to ${p.name}`
            }
            onPress={() => setOpen(p.id as PaidPlanId)}
          />
        ))}
      </View>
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

function PlanCard({
  plan,
  price,
  current,
  popular,
  action,
  onPress,
}: {
  plan: Plan;
  price: string;
  current: boolean;
  popular: boolean;
  action: string | null;
  onPress: () => void;
}) {
  const s = useKitScale();
  const colors = useColors();
  const body = (light: boolean) => (
    <View style={{ gap: s(8) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <KitText
          style={{
            fontFamily: fonts.bold,
            fontSize: s(20),
            color: light ? colors.offWhite : colors.white,
          }}
        >
          {plan.name}
        </KitText>
        {current ? (
          <Pill tone={light ? 'onBrand' : 'muted'} label="Current plan" />
        ) : popular ? (
          <Pill tone="onBrand" label="Most popular" />
        ) : null}
      </View>
      <KitText
        style={{
          fontFamily: fonts.semiBold,
          fontSize: s(16),
          color: light ? colors.offWhite : colors.pink,
        }}
      >
        {price}
      </KitText>
      <KitText
        style={{
          fontFamily: fonts.regular,
          fontSize: s(13),
          color: light ? colors.offWhite : colors.muted,
          opacity: light ? 0.85 : 1,
        }}
      >
        {plan.tagline}
      </KitText>
      <View style={{ gap: s(6), marginTop: s(4) }}>
        {plan.perks.map((p) => (
          <Perk key={p} text={p} light={light} />
        ))}
      </View>
      {action ? (
        <View style={{ marginTop: s(8) }}>
          <PrimaryButton label={action} onPress={onPress} />
        </View>
      ) : null}
    </View>
  );
  return popular ? (
    <GradientView gradient={gradients.bioCard} style={{ borderRadius: s(22), padding: s(18) }}>
      {body(true)}
    </GradientView>
  ) : (
    <Card
      style={{
        padding: s(18),
        borderColor: current ? colors.violet : colors.border,
        borderWidth: current ? 2 : 1,
      }}
    >
      {body(false)}
    </Card>
  );
}
