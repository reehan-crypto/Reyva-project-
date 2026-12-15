import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, View } from 'react-native';

import { KitText } from '@/components/kit';
import { PrimaryButton, TextButton } from '@/features/auth/parts';
import { Hint, Label, SettingsFrame } from '@/features/setup';
import { fonts, useColors, useKitScale } from '@/theme';

import type { UserProfile } from '@/features/data';

import { GlassCard, Glows, GradientText, Tile } from './glass';
import { Card, Perk, Pill } from './parts';
import { formatPrice, longDate, planWith } from './plans';
import { demoBilling, setDemoBilling } from './demoBilling';
import { billing, usePayments, usePlans } from './store';
import {
  STORE_SOURCES,
  type DailyLimits,
  type Payment,
  type PaymentSource,
  type PlanId,
} from './types';

export const SOURCE_NAMES: Record<PaymentSource, string> = {
  app_store: 'App Store',
  google_play: 'Google Play',
  bml: 'Bank of Maldives',
  mib: 'Maldives Islamic Bank',
  transfer: 'Bank transfer',
  test: 'Test payment',
};

/** Short names for the "Paid with" tile. */
const SHORT_SOURCE: Record<PaymentSource, string> = {
  app_store: 'App Store',
  google_play: 'Google Play',
  bml: 'BML',
  mib: 'MIB',
  transfer: 'Transfer',
  test: 'Test',
};
const shortDate = (ms: number) =>
  new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const monthYear = (ms: number) =>
  new Date(ms).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });

/** My profile → Billing & Subscription: plan, status, next billing date, history. */
export function BillingScreen({ me }: { me: UserProfile }) {
  const s = useKitScale();
  const colors = useColors();
  const router = useRouter();
  const { sub, settings, mine: planId, plan } = usePlans(me.uid);
  const payments = usePayments(me.uid);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const paid = planId !== 'free' && sub;
  const inStore = !!sub && STORE_SOURCES.includes(sub.source);
  const keep = async () => {
    if (!sub) return;
    setBusy(true);
    try {
      if (inStore)
        await billing.manageInStore(sub.source as 'app_store', settings.products[sub.plan]);
      else await billing.resume();
    } catch {
      setNote('That didn’t work. Try again.');
    }
    setBusy(false);
  };
  const restore = async () => {
    setBusy(true);
    setNote(null);
    try {
      await billing.restore(me.uid);
      setNote('Purchases restored.');
    } catch {
      setNote('Nothing to restore, or the store could not be reached.');
    }
    setBusy(false);
  };
  if (sub === undefined)
    return <SettingsFrame title="Billing & Subscription">{null}</SettingsFrame>;

  return (
    <SettingsFrame title="Billing & Subscription">
      <View style={{ marginTop: s(20) }}>
        <Glows />
        <GlassCard style={{ gap: s(6) }}>
          <View
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
          >
            <KitText style={{ fontFamily: fonts.medium, fontSize: s(13), color: colors.muted }}>
              Your plan
            </KitText>
            <Pill
              tone={paid && sub.status === 'past_due' ? 'warn' : 'muted'}
              label={
                !paid
                  ? 'Free'
                  : sub.status === 'canceling'
                    ? `Ends ${longDate(sub.periodEnd)}`
                    : sub.status === 'past_due'
                      ? 'Payment failed'
                      : '● Active'
              }
            />
          </View>
          <GradientText text={plan.name} size={s(34)} />
          {paid ? (
            <>
              <KitText style={{ fontFamily: fonts.semiBold, fontSize: s(16), color: colors.white }}>
                {`${formatPrice(sub.amount, sub.currency)} `}
                <KitText
                  style={{ fontFamily: fonts.regular, fontSize: s(13), color: colors.muted }}
                >
                  / month
                </KitText>
              </KitText>
              <View style={{ flexDirection: 'row', gap: s(8), marginTop: s(12) }}>
                <Tile
                  label={
                    sub.status === 'canceling'
                      ? 'Ends'
                      : sub.status === 'past_due'
                        ? 'Was due'
                        : 'Next billing'
                  }
                  value={shortDate(sub.periodEnd)}
                />
                <Tile label="Paid with" value={SHORT_SOURCE[sub.source]} />
                <Tile label="Since" value={monthYear(sub.startedAt)} />
              </View>
            </>
          ) : (
            <View style={{ gap: s(6), marginTop: s(4) }}>
              {plan.perks.map((p) => (
                <Perk key={p} text={p} />
              ))}
            </View>
          )}
        </GlassCard>
      </View>

      <View style={{ marginTop: s(20), gap: s(6) }}>
        <PrimaryButton
          label={
            planId === 'free'
              ? 'See plans'
              : planId === 'professional'
                ? 'Change plan'
                : 'Upgrade or change plan'
          }
          onPress={() => router.push('/my-profile/billing/plans')}
        />
        {paid && sub.status === 'canceling' ? (
          <View style={{ alignItems: 'center' }}>
            <TextButton
              label={busy ? 'One moment…' : 'Keep my plan'}
              disabled={busy}
              onPress={keep}
            />
          </View>
        ) : paid ? (
          <View style={{ alignItems: 'center' }}>
            <TextButton
              label="Cancel subscription"
              onPress={() => router.push('/my-profile/billing/cancel')}
            />
          </View>
        ) : null}
        {note ? <Hint>{note}</Hint> : null}
      </View>

      {paid ? (
        <>
          <Label>{`What you get with ${plan.name}`}</Label>
          <Card style={{ gap: s(10) }}>
            {plan.perks.map((p) => (
              <Perk key={p} text={p} />
            ))}
          </Card>
        </>
      ) : null}

      <Label>Payment history</Label>
      {payments.length ? (
        <Card style={{ padding: 0 }}>
          {payments.map((p, i) => (
            <HistoryRow
              key={p.id}
              p={p}
              last={i === payments.length - 1}
              limits={settings.limits}
            />
          ))}
        </Card>
      ) : (
        <Hint>No payments yet.</Hint>
      )}
      <Hint>Matching and chatting with your matches are always free, on every plan.</Hint>
      {Platform.OS !== 'web' && settings.storesLive ? (
        <View style={{ alignItems: 'center', marginTop: s(8) }}>
          <TextButton label="Restore purchases" disabled={busy} onPress={restore} />
        </View>
      ) : null}
      {billing === demoBilling ? (
        // Preview only: sample states to look at.
        <View style={{ alignItems: 'center', marginTop: s(8) }}>
          <TextButton
            label="Preview: sample plan paid with BML"
            onPress={() => setDemoBilling('advanced')}
          />
          <TextButton
            label="Preview: Free, today’s swipes used"
            onPress={() => setDemoBilling('out-of-swipes')}
          />
        </View>
      ) : null}
    </SettingsFrame>
  );
}

function HistoryRow({
  p,
  last,
  limits,
}: {
  p: Payment;
  last: boolean;
  limits: Record<PlanId, DailyLimits>;
}) {
  const colors = useColors();
  const s = useKitScale();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        padding: s(14),
        gap: s(10),
        borderBottomWidth: last ? 0 : 1,
        borderColor: colors.border,
      }}
    >
      <View style={{ flex: 1 }}>
        <KitText style={{ fontFamily: fonts.semiBold, fontSize: s(14), color: colors.white }}>
          {`${planWith(p.plan, limits).name} · ${longDate(p.at)}`}
        </KitText>
        <KitText style={{ fontFamily: fonts.regular, fontSize: s(12), color: colors.muted }}>
          {`${SOURCE_NAMES[p.source]} · ${p.reference}`}
        </KitText>
        {p.status === 'failed' && p.note ? (
          <KitText style={{ fontFamily: fonts.regular, fontSize: s(12), color: colors.muted }}>
            {`Not accepted: ${p.note}`}
          </KitText>
        ) : null}
      </View>
      <View style={{ alignItems: 'flex-end', gap: s(4) }}>
        <KitText style={{ fontFamily: fonts.semiBold, fontSize: s(14), color: colors.white }}>
          {formatPrice(p.amount, p.currency)}
        </KitText>
        {p.status === 'paid' ? (
          <Pill label="Paid" />
        ) : (
          <Pill
            tone="warn"
            label={
              p.status === 'pending'
                ? 'Checking'
                : p.status === 'failed'
                  ? p.source === 'transfer'
                    ? 'Not accepted'
                    : 'Failed'
                  : 'Refunded'
            }
          />
        )}
      </View>
    </View>
  );
}
