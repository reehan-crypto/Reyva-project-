import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Modal, Platform, View } from 'react-native';

import { KitText } from '@/components/kit';
import { ErrorText, PrimaryButton } from '@/features/auth/parts';
import type { UserProfile } from '@/features/data';
import { Hint, SettingsFrame } from '@/features/setup';
import { fonts, useColors, useKitScale } from '@/theme';

import { BillingCancelled } from './backend';
import { Card, Pill } from './parts';
import { formatPrice, isUpgrade, longDate, planWith } from './plans';
import { billing, usePlans, useStorePrices } from './store';
import type { PaidPlanId } from './types';

/**
 * Checkout in the apps: the App Store / Google Play subscription sheet (Apple 3.1.1 and Google
 * Play billing rules). The server checks the purchase with the store before the plan starts.
 * BML and MIB (MVR or USD) are on the Reyva website checkout instead.
 */
export function CheckoutScreen({ me, planId }: { me: UserProfile; planId: PaidPlanId }) {
  const s = useKitScale();
  const colors = useColors();
  const router = useRouter();
  const { settings, sub, mine, now } = usePlans(me.uid);
  const storePrices = useStorePrices(settings);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<'now' | 'renewal' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const plan = planWith(planId, settings.limits);
  const google = Platform.OS === 'android';
  const storeName = google ? 'Google Play' : 'Apple';
  const switching = mine !== 'free';
  const downgrade = switching && !isUpgrade(mine, planId);
  const price = storePrices[planId] ?? formatPrice(settings.prices[planId].USD, 'USD');

  const pay = async () => {
    setBusy(true);
    setError(null);
    try {
      const later = downgrade;
      await billing.buy(me.uid, planId, settings, sub ?? null);
      setDone(later ? 'renewal' : 'now');
    } catch (e) {
      if (!(e instanceof BillingCancelled))
        setError(e instanceof Error && e.message ? e.message : 'The purchase didn’t go through.');
    }
    setBusy(false);
  };

  return (
    <SettingsFrame title="Checkout">
      <Card style={{ marginTop: s(20), gap: s(8) }}>
        <View
          style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <KitText
            style={{ fontFamily: fonts.bold, fontSize: s(20), color: colors.white }}
          >{`Reyva ${plan.name}`}</KitText>
          <Pill label="Monthly" />
        </View>
        <KitText style={{ fontFamily: fonts.regular, fontSize: s(13), color: colors.muted }}>
          {plan.perks.join(' · ')}
        </KitText>
        <View style={{ height: 1, backgroundColor: colors.border, marginVertical: s(6) }} />
        <Line label="Monthly price" value={price} strong />
        {switching && sub ? (
          <Line
            label={downgrade ? 'Starts on' : 'Starts'}
            value={downgrade ? longDate(sub.periodEnd) : 'Today'}
          />
        ) : (
          <Line label="Renews on" value={longDate(now + 30 * 24 * 3600 * 1000)} />
        )}
      </Card>
      <Hint>
        {google
          ? `Paid with your Google Play account${switching && !downgrade ? ', with credit for the rest of this month' : ''}. Renews monthly until you cancel in Google Play → Subscriptions.`
          : `Paid with your Apple ID${switching && !downgrade ? ', with credit for the rest of this month' : ''}. Renews monthly until you cancel in Settings → Apple ID → Subscriptions.`}
      </Hint>

      <View style={{ marginTop: s(24) }}>
        <ErrorText>{error}</ErrorText>
        <View style={{ marginTop: error ? s(10) : 0 }}>
          <PrimaryButton
            label={busy ? 'Processing…' : `Subscribe with ${storeName}`}
            disabled={busy}
            onPress={pay}
          />
        </View>
      </View>
      <Hint>Matching and chatting with your matches stay free, whatever you choose.</Hint>

      <Modal
        transparent
        visible={done !== null}
        animationType="fade"
        onRequestClose={() => setDone(null)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: '#000000B3',
            justifyContent: 'center',
            padding: s(24),
          }}
        >
          <Card style={{ padding: s(24), alignItems: 'center', gap: s(10) }}>
            <KitText style={{ fontSize: s(36) }}>🎉</KitText>
            <KitText
              style={{
                fontFamily: fonts.bold,
                fontSize: s(22),
                color: colors.white,
                textAlign: 'center',
              }}
            >
              {done === 'renewal'
                ? `${plan.name} starts at your next renewal`
                : `You’re on ${plan.name}`}
            </KitText>
            <KitText
              style={{
                fontFamily: fonts.regular,
                fontSize: s(14),
                color: colors.muted,
                textAlign: 'center',
              }}
            >
              {plan.perks.slice(0, 2).join(' · ')}
            </KitText>
            <View style={{ alignSelf: 'stretch', marginTop: s(8) }}>
              <PrimaryButton
                label="Done"
                onPress={() => {
                  setDone(null);
                  router.replace('/my-profile/billing');
                }}
              />
            </View>
          </Card>
        </View>
      </Modal>
    </SettingsFrame>
  );
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  const colors = useColors();
  const s = useKitScale();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: s(10) }}>
      <KitText
        style={{
          fontFamily: strong ? fonts.semiBold : fonts.regular,
          fontSize: s(14),
          color: strong ? colors.white : colors.muted,
        }}
      >
        {label}
      </KitText>
      <KitText
        style={{
          fontFamily: fonts.semiBold,
          fontSize: s(14),
          color: colors.white,
          flexShrink: 1,
          textAlign: 'right',
        }}
      >
        {value}
      </KitText>
    </View>
  );
}
