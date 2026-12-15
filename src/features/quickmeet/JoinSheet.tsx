import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';

import { KitText } from '@/components/kit';
import { TextButton } from '@/features/auth/parts';
import { useNow } from '@/features/billing/store';
import {
  backend,
  canLike,
  isLive,
  PLAN_INFO,
  QUICK_MEET_PLANS,
  untilFor,
  useProfile,
  type QuickMeetPlan,
  type QuickMeetWhen,
  type UserProfile,
} from '@/features/data';
import { GlassButton, GradientButton, Sheet, useGlass } from '@/features/foryou/parts';
import { fonts, useColors, useKitScale } from '@/theme';

import { Orb } from './icons';
import { WhenSwitch } from './WhenSwitch';

/**
 * Set my plan: pick a category and when, choose who may see you, Go live. It ends by itself.
 * Privacy (approved 2026-12-14): verified-only, only your area shows (never distance), Stop now.
 */
export function JoinSheet({
  me,
  visible,
  initialPlan,
  onClose,
}: {
  me: UserProfile;
  visible: boolean;
  initialPlan?: QuickMeetPlan;
  onClose: () => void;
}) {
  const s = useKitScale();
  const colors = useColors();
  const g = useGlass();
  const router = useRouter();
  const { refresh } = useProfile();
  const now = useNow();
  const live = isLive(me.quickMeet, now) ? me.quickMeet : null;
  const [plan, setPlan] = useState<QuickMeetPlan>(live?.plan ?? initialPlan ?? 'coffee');
  const [when, setWhen] = useState<QuickMeetWhen>(live?.when ?? 'tonight');
  const [verifiedOnly, setVerifiedOnly] = useState(live?.verifiedOnly ?? false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Each time the sheet opens it starts from the current plan.
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setPlan(live?.plan ?? initialPlan ?? 'coffee');
      setWhen(live?.when ?? 'tonight');
      setVerifiedOnly(live?.verifiedOnly ?? false);
      setError(null);
    }
  }

  const save = async (on: boolean) => {
    setBusy(true);
    setError(null);
    try {
      await backend.setQuickMeet(
        me,
        on ? { plan, when, until: untilFor(when, Date.now()), verifiedOnly } : null,
      );
      await refresh();
      onClose();
    } catch {
      setError('That didn’t save. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const area = me.location?.place ? `${me.location.place} area` : 'your area';
  return (
    <Sheet visible={visible} onClose={onClose}>
      <KitText style={{ fontFamily: fonts.bold, fontSize: s(22), color: colors.white }}>
        Your plan
      </KitText>
      <KitText
        style={{ fontFamily: fonts.regular, fontSize: s(13), color: colors.muted, marginTop: s(2) }}
      >
        People with the same plan see you first. You still show on Home.
      </KitText>
      {!canLike(me) ? (
        <View style={{ marginTop: s(18), gap: s(12) }}>
          <KitText style={{ fontFamily: fonts.regular, fontSize: s(14), color: colors.white }}>
            Add a photo to join Quick Meet.
          </KitText>
          <GradientButton
            label="Add a photo"
            onPress={() => {
              onClose();
              router.push('/my-profile/edit');
            }}
          />
        </View>
      ) : (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: s(10), marginTop: s(16) }}>
            {QUICK_MEET_PLANS.map((p) => {
              const on = p === plan;
              const c = PLAN_INFO[p].color;
              return (
                <Pressable
                  key={p}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={PLAN_INFO[p].name}
                  onPress={() => setPlan(p)}
                  style={{
                    width: '48%',
                    flexGrow: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: s(10),
                    padding: s(10),
                    borderRadius: s(18),
                    borderWidth: 1,
                    borderColor: on ? `${c}CC` : g.line,
                    backgroundColor: on ? `${c}26` : g.fill,
                  }}
                >
                  <Orb plan={p} size={34} />
                  <KitText
                    numberOfLines={1}
                    style={{
                      flex: 1,
                      fontFamily: fonts.semiBold,
                      fontSize: s(14),
                      color: colors.white,
                    }}
                  >
                    {PLAN_INFO[p].name}
                  </KitText>
                </Pressable>
              );
            })}
          </View>
          <View style={{ marginTop: s(14) }}>
            <WhenSwitch value={when} onChange={setWhen} />
          </View>
          <View
            style={{
              marginTop: s(14),
              borderRadius: s(18),
              borderWidth: 1,
              borderColor: g.line,
              backgroundColor: g.fill,
              paddingHorizontal: s(14),
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                minHeight: s(54),
                gap: s(10),
                borderBottomWidth: 1,
                borderColor: g.divider,
              }}
            >
              <KitText
                style={{ flex: 1, fontFamily: fonts.medium, fontSize: s(14), color: colors.white }}
              >
                Only verified people see me
              </KitText>
              <Switch
                value={verifiedOnly}
                onValueChange={setVerifiedOnly}
                accessibilityLabel="Only verified people see me"
                trackColor={{ true: colors.violet, false: colors.border }}
                thumbColor="#FFFFFF"
              />
            </View>
            <KitText
              style={{
                paddingVertical: s(12),
                fontFamily: fonts.regular,
                fontSize: s(12),
                lineHeight: s(18),
                color: colors.muted,
              }}
            >
              {`Others see “${area}”, never your distance. Your plan ends by itself ${when === 'weekend' ? 'on Saturday at 11:59 pm' : 'at 11:59 pm'}.`}
            </KitText>
          </View>
          {error ? (
            <KitText style={{ marginTop: s(8), fontSize: s(13), color: colors.pink }}>
              {error}
            </KitText>
          ) : null}
          <View style={{ marginTop: s(16), gap: s(10) }}>
            <GradientButton
              label={busy ? 'Saving…' : live ? 'Update my plan' : 'Go live'}
              disabled={busy}
              onPress={() => save(true)}
            />
            {live ? <GlassButton label="Stop now" onPress={() => save(false)} /> : null}
          </View>
        </>
      )}
      <View style={{ alignItems: 'center', marginTop: s(4) }}>
        <TextButton label="Not now" onPress={onClose} />
      </View>
    </Sheet>
  );
}
