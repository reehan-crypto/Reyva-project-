import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop, SvgXml } from 'react-native-svg';

import { KitText } from '@/components/kit';
import { TextButton } from '@/features/auth/parts';
import { FEATURES } from '@/features/billing/plans';
import { usePlans } from '@/features/billing/store';
import type { BoostStatus, UserProfile } from '@/features/data';
import { boltSvg } from '@/features/quickmeet/icons';
import { fonts, useColors, useKitScale } from '@/theme';

import { useBoost } from './hooks';
import { Glass, GradientButton } from './parts';

export const BOOST_MINUTES = 30;

/** Ticks every second while `until` is in the future; returns ms left. */
function useLeft(until: number | undefined) {
  const [now, setNow] = useState(() => Date.now());
  const running = !!until && until > now;
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);
  return until ? Math.max(0, until - now) : 0;
}

const mmss = (ms: number) => {
  const sec = Math.ceil(ms / 1000);
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
};

/** Boost state for My profile (the hook loads only on Professional). */
export function useMyBoost(me: UserProfile) {
  const { mine } = usePlans(me.uid);
  const allowed = FEATURES[mine].boostsPerWeek > 0;
  const boost = useBoost(me.uid, allowed);
  const left = useLeft(boost.status?.until);
  return { allowed, ...boost, msLeft: left };
}

/** Photo with a countdown ring that fills while the Boost runs. */
export function BoostRing({
  size,
  msLeft,
  children,
}: {
  size: number;
  msLeft: number;
  children: React.ReactNode;
}) {
  const pad = 6;
  const r = size / 2 + pad - 2;
  const c = 2 * Math.PI * r;
  const done = 1 - msLeft / (BOOST_MINUTES * 60_000);
  const box = size + pad * 2;
  return (
    <View style={{ width: box, height: box, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={box} height={box} style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id="br" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#8B2CFF" />
            <Stop offset="1" stopColor="#FF2B9D" />
          </LinearGradient>
        </Defs>
        <Circle cx={box / 2} cy={box / 2} r={r} stroke="#FFFFFF1F" strokeWidth={3} fill="none" />
        <Circle
          cx={box / 2}
          cy={box / 2}
          r={r}
          stroke="url(#br)"
          strokeWidth={3.5}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c * Math.min(1, Math.max(0.02, done))} ${c}`}
          transform={`rotate(-90 ${box / 2} ${box / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

/**
 * Boost in My profile (Professional: 1 a week, 30 minutes at the front of decks nearby).
 * Running: "Boosted · 18:32 left" and how many people saw you so far.
 */
export function BoostCard({
  allowed,
  status,
  msLeft,
  onStart,
}: {
  allowed: boolean;
  status: BoostStatus | null;
  msLeft: number;
  onStart: () => Promise<void>;
}) {
  const s = useKitScale();
  const colors = useColors();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (allowed && msLeft > 0 && status) {
    return (
      <View style={{ marginTop: s(18), gap: s(12), alignItems: 'center' }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: s(6),
            paddingHorizontal: s(12),
            height: s(28),
            borderRadius: s(14),
            backgroundColor: '#8B2CFF33',
            borderWidth: 1,
            borderColor: '#FF2B9D80',
          }}
        >
          <SvgXml xml={boltSvg('#FFD24A')} width={s(14)} height={s(14)} />
          <KitText style={{ fontFamily: fonts.semiBold, fontSize: s(12), color: colors.white }}>
            {`Boosted · ${mmss(msLeft)} left`}
          </KitText>
        </View>
        <Glass
          style={{
            alignSelf: 'stretch',
            paddingHorizontal: s(16),
            height: s(54),
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <KitText style={{ fontFamily: fonts.regular, fontSize: s(14), color: colors.muted }}>
            Seen so far
          </KitText>
          <KitText style={{ fontFamily: fonts.bold, fontSize: s(17), color: colors.white }}>
            {status.seen === 1 ? '1 person' : `${status.seen} people`}
          </KitText>
        </Glass>
      </View>
    );
  }

  const title = (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: s(6) }}>
        <SvgXml xml={boltSvg('#FFD24A')} width={s(16)} height={s(16)} />
        <KitText style={{ fontFamily: fonts.semiBold, fontSize: s(16), color: colors.white }}>
          Boost
        </KitText>
      </View>
      <KitText style={{ fontFamily: fonts.regular, fontSize: s(12), color: colors.muted }}>
        {allowed
          ? status
            ? status.left > 0
              ? `${status.left} left this week`
              : 'Used this week'
            : ''
          : 'Professional'}
      </KitText>
    </View>
  );
  return (
    <Glass style={{ marginTop: s(18), padding: s(16), gap: s(6) }}>
      {title}
      <KitText style={{ fontFamily: fonts.regular, fontSize: s(13), color: colors.muted }}>
        {allowed
          ? status && status.left === 0
            ? 'Your next Boost comes on Monday.'
            : `Be seen first by people nearby for ${BOOST_MINUTES} minutes.`
          : `Be seen first for ${BOOST_MINUTES} minutes, once a week, with Professional.`}
      </KitText>
      {error ? (
        <KitText style={{ fontFamily: fonts.regular, fontSize: s(12), color: colors.pink }}>
          {error}
        </KitText>
      ) : null}
      {allowed ? (
        status && status.left > 0 ? (
          <View style={{ marginTop: s(8) }}>
            <GradientButton
              label={busy ? 'Starting…' : 'Boost now'}
              height={48}
              disabled={busy}
              onPress={async () => {
                setBusy(true);
                setError(null);
                try {
                  await onStart();
                } catch {
                  setError('Boost could not start. Please try again.');
                } finally {
                  setBusy(false);
                }
              }}
            />
          </View>
        ) : null
      ) : (
        <View style={{ alignSelf: 'flex-start' }}>
          <TextButton label="See plans" onPress={() => router.push('/my-profile/billing/plans')} />
        </View>
      )}
    </Glass>
  );
}
