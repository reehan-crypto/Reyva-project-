import { useState } from 'react';
import {
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GradientView, KitText } from '@/components/kit';
import { ErrorText, PrimaryButton } from '@/features/auth/parts';
import type { UserProfile } from '@/features/data';
import { fonts, gradients, useColors, useKitScale } from '@/theme';

import { BillingCancelled } from './backend';
import { Perk } from './parts';
import { formatPrice, isUpgrade, longDate, planWith } from './plans';
import { billing, useLikesTeaser, usePlans, useStorePrices } from './store';
import { STORE_SOURCES, type LikesTeaser, type PaidPlanId } from './types';

const LOGO_RATIO = 278 / 900;
const TABS: { id: PaidPlanId; label: string }[] = [
  { id: 'standard', label: 'Standard' },
  { id: 'advanced', label: 'Advanced' },
  { id: 'professional', label: 'Pro' },
];

/** The plan the sheet opens on: one step up from today's, Advanced from Free. */
const suggested = (mine: string): PaidPlanId =>
  mine === 'advanced' || mine === 'professional' ? 'professional' : 'advanced';

/**
 * "One sheet" upgrade (Reehan, 2026-12-14): tap upgrade anywhere and one sheet slides up with the
 * tiers as tabs, the perks, and one Continue button that opens the App Store / Google Play sheet.
 * Above it: blurred faces of people who already like you (option B), or a gradient banner with
 * the perks when nobody has yet, or when the person can already see who likes them.
 */
export function UpgradeSheet({
  me,
  visible,
  initialPlan,
  onClose,
}: {
  me: UserProfile;
  visible: boolean;
  initialPlan?: PaidPlanId;
  onClose: () => void;
}) {
  const s = useKitScale();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { settings, sub, mine } = usePlans(me.uid);
  const storePrices = useStorePrices(settings);
  const teaser = useLikesTeaser(me.uid, visible);
  const [picked, setPicked] = useState<PaidPlanId | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<'now' | 'renewal' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const planId = picked ?? initialPlan ?? suggested(mine);
  const plan = planWith(planId, settings.limits);
  const price = storePrices[planId] ?? formatPrice(settings.prices[planId].USD, 'USD');
  const google = Platform.OS === 'android';
  // Bought on the website: change plans once that month is over (no second subscription).
  const elsewhere = !!sub && mine !== 'free' && !STORE_SOURCES.includes(sub.source);
  const current = planId === mine;
  const downgrade = mine !== 'free' && !isUpgrade(mine, planId);
  const seesLikes = planWith(mine, settings.limits).limits.likesYou;
  const showLikes = !!teaser && teaser.count > 0 && !seesLikes;

  const close = () => {
    setPicked(null);
    setDone(null);
    setError(null);
    onClose();
  };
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
    <Modal transparent visible={visible} animationType="slide" onRequestClose={close}>
      <View style={{ flex: 1, backgroundColor: colors.night }}>
        <View style={{ flex: 1, paddingTop: insets.top }}>
          {showLikes ? (
            <WhoLikesYou teaser={teaser} unlockWith={planWith('advanced', settings.limits).name} />
          ) : teaser ? (
            <PerkBanner topInset={insets.top} />
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={close}
            hitSlop={12}
            style={{
              position: 'absolute',
              top: insets.top + s(14),
              right: s(16),
              width: s(36),
              height: s(36),
              borderRadius: s(18),
              backgroundColor: showLikes ? colors.surface : '#FFFFFF26',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <KitText style={{ fontSize: s(16), color: showLikes ? colors.white : colors.offWhite }}>
              ✕
            </KitText>
          </Pressable>
        </View>

        <View
          style={{
            backgroundColor: colors.surface,
            borderTopLeftRadius: s(28),
            borderTopRightRadius: s(28),
            borderTopWidth: 1,
            borderColor: colors.border,
            paddingHorizontal: s(20),
            paddingTop: s(10),
            paddingBottom: insets.bottom + s(20),
            gap: s(14),
          }}
        >
          <View
            style={{
              alignSelf: 'center',
              width: s(40),
              height: s(4),
              borderRadius: s(2),
              backgroundColor: colors.border,
            }}
          />
          {done ? (
            <View style={{ alignItems: 'center', gap: s(10), paddingVertical: s(10) }}>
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
              <View style={{ alignSelf: 'stretch', marginTop: s(6) }}>
                <PrimaryButton label="Done" onPress={close} />
              </View>
            </View>
          ) : (
            <>
              <Tabs value={planId} onChange={setPicked} mine={mine} />
              <GradientView
                gradient={gradients.tagline}
                style={{ borderRadius: s(20), padding: s(16), gap: s(6) }}
              >
                {plan.perks.map((p) => (
                  <Perk key={p} text={p} light />
                ))}
              </GradientView>
              <ErrorText>{error}</ErrorText>
              <PrimaryButton
                label={
                  busy
                    ? 'Processing…'
                    : current
                      ? `You’re on ${plan.name}`
                      : `Continue · ${price} / month`
                }
                disabled={busy || current || elsewhere}
                onPress={pay}
              />
              <KitText
                style={{
                  fontFamily: fonts.regular,
                  fontSize: s(11),
                  lineHeight: s(16),
                  color: colors.muted,
                  textAlign: 'center',
                }}
              >
                {elsewhere
                  ? `You can change plans after your current plan ends on ${longDate(sub!.periodEnd)}.`
                  : `${google ? 'Paid with your Google Play account' : 'Paid with your Apple ID'}${
                      downgrade && sub
                        ? `, from ${longDate(sub.periodEnd)}`
                        : mine !== 'free'
                          ? ', with credit for the rest of this month'
                          : ''
                    }. Renews monthly, cancel anytime. Matching and chat are always free.`}
              </KitText>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

function Tabs({
  value,
  onChange,
  mine,
}: {
  value: PaidPlanId;
  onChange: (v: PaidPlanId) => void;
  mine: string;
}) {
  const s = useKitScale();
  const colors = useColors();
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        padding: s(4),
        borderRadius: s(16),
        backgroundColor: colors.night,
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      {TABS.map((t) => {
        const on = t.id === value;
        const label = (
          <KitText
            style={{
              fontFamily: on ? fonts.semiBold : fonts.medium,
              fontSize: s(14),
              color: on ? colors.offWhite : colors.muted,
            }}
          >
            {t.label}
          </KitText>
        );
        return (
          <Pressable
            key={t.id}
            accessibilityRole="tab"
            accessibilityLabel={t.id === mine ? `${t.label}, your plan` : t.label}
            accessibilityState={{ selected: on }}
            onPress={() => onChange(t.id)}
            style={{ flex: 1, borderRadius: s(12), overflow: 'hidden' }}
          >
            {on ? (
              <GradientView
                gradient={gradients.tagline}
                style={{ paddingVertical: s(10), alignItems: 'center' }}
              >
                {label}
              </GradientView>
            ) : (
              <View style={{ paddingVertical: s(10), alignItems: 'center' }}>{label}</View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Option B: who already likes you, blurred, with the count. */
function WhoLikesYou({ teaser, unlockWith }: { teaser: LikesTeaser; unlockWith: string }) {
  const s = useKitScale();
  const colors = useColors();
  const size = s(76);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: s(14) }}>
      <Image
        source={require('../../../assets/brand/reyva-logo.png')}
        accessibilityLabel="Reyva"
        style={{ width: s(110), height: s(110 * LOGO_RATIO) }}
      />
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ flexDirection: 'row', marginTop: s(6) }}
      >
        {(teaser.faces.length ? teaser.faces : [0, 1, 2]).map((f, i) => (
          <View
            key={i}
            style={{
              width: size,
              height: size,
              borderRadius: size / 2,
              marginLeft: i ? -s(18) : 0,
              overflow: 'hidden',
              borderWidth: 2,
              borderColor: colors.night,
              backgroundColor: colors.violet,
            }}
          >
            {teaser.faces.length ? (
              <Image
                source={typeof f === 'string' ? { uri: f } : f}
                blurRadius={s(16)}
                resizeMode="cover"
                style={{ width: '100%', height: '100%', transform: [{ scale: 1.3 }] }}
              />
            ) : (
              <GradientView gradient={gradients.tagline} style={{ flex: 1, opacity: 0.6 }} />
            )}
          </View>
        ))}
      </View>
      <KitText
        style={{ fontFamily: fonts.bold, fontSize: s(24), color: colors.white, marginTop: s(4) }}
      >
        {teaser.count === 1 ? '1 person likes you' : `${teaser.count} people like you`}
      </KitText>
      <KitText style={{ fontFamily: fonts.regular, fontSize: s(14), color: colors.muted }}>
        {`See who they are with ${unlockWith}`}
      </KitText>
    </View>
  );
}

const SLIDES = [
  ['Swipe without limits', 'Meet more people every day, and never miss a match.'],
  ['See who likes you', 'Skip the guessing and match with people who already like you.'],
  ['Stand out', 'Super Likes and a priority profile get you noticed first.'],
];

/** Option C (fallback): gradient banner with perk slides. */
function PerkBanner({ topInset }: { topInset: number }) {
  const s = useKitScale();
  const colors = useColors();
  const { width } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) =>
    setPage(Math.round(e.nativeEvent.contentOffset.x / width));
  return (
    <GradientView
      gradient={gradients.tagline}
      style={{ flex: 1, marginTop: -topInset, paddingTop: topInset, justifyContent: 'center' }}
    >
      <Image
        source={require('../../../assets/brand/reyva-logo.png')}
        accessibilityLabel="Reyva"
        style={{
          alignSelf: 'center',
          width: s(100),
          height: s(100 * LOGO_RATIO),
          tintColor: colors.offWhite,
        }}
      />
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScroll}
        onScroll={Platform.OS === 'web' ? onScroll : undefined}
        scrollEventThrottle={64}
        style={{ flexGrow: 0, marginTop: s(18) }}
      >
        {SLIDES.map(([title, body]) => (
          <View key={title} style={{ width, paddingHorizontal: s(28), gap: s(8) }}>
            <KitText
              style={{
                fontFamily: fonts.bold,
                fontSize: s(26),
                color: colors.offWhite,
                textAlign: 'center',
              }}
            >
              {title}
            </KitText>
            <KitText
              style={{
                fontFamily: fonts.regular,
                fontSize: s(14),
                lineHeight: s(21),
                color: colors.offWhite,
                textAlign: 'center',
                opacity: 0.9,
              }}
            >
              {body}
            </KitText>
          </View>
        ))}
      </ScrollView>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: s(6), marginTop: s(16) }}>
        {SLIDES.map((_, i) => (
          <View
            key={i}
            style={{
              width: i === page ? s(20) : s(6),
              height: s(6),
              borderRadius: s(3),
              backgroundColor: i === page ? colors.offWhite : '#FFFFFF80',
            }}
          />
        ))}
      </View>
    </GradientView>
  );
}
