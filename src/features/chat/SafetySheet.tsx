import { useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import { ChipGroup, KitText } from '@/components/kit';
import { ErrorText, PrimaryButton } from '@/features/auth/parts';
import { backend, type ReportReason, type UserProfile } from '@/features/data';
import { Label, ToggleChip } from '@/features/setup';
import { fonts, useColors, useKitScale } from '@/theme';

import { confirmAction, useText } from './parts';

const chevronSvg =
  '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="m9 6 6 6-6 6" stroke="#B9B0C8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const REASONS: [ReportReason, string][] = [
  ['fake', 'Fake profile'],
  ['inappropriate-photos', 'Inappropriate photos'],
  ['harassment', 'Harassment'],
  ['scam', 'Scam or spam'],
  ['underage', 'Underage'],
  ['other', 'Something else'],
];

export type SafetyOutcome = 'hidden' | 'unmatched' | 'blocked' | 'reported';

/**
 * Hide and Report: hide, unmatch (when matched), block, or report with a reason. Every choice
 * takes the person out of view for whoever chose it; reporting also hides them.
 */
export function SafetySheet({
  me,
  person,
  matchId,
  visible,
  onClose,
  onDone,
}: {
  me: UserProfile;
  person: UserProfile;
  /** Set when the two are matched: adds Unmatch. */
  matchId?: string;
  visible: boolean;
  onClose: () => void;
  onDone: (outcome: SafetyOutcome) => void;
}) {
  const t = useText();
  const colors = useColors();
  const s = useKitScale();
  const insets = useSafeAreaInsets();
  const [reason, setReason] = useState<ReportReason>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (outcome: SafetyOutcome, work: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await work();
      setBusy(false);
      setReason(undefined);
      onDone(outcome);
    } catch {
      setBusy(false);
      setError('Something went wrong. Please try again.');
    }
  };

  const hide = () => run('hidden', () => backend.hide(me.uid, person.uid));
  const unmatch = () =>
    confirmAction(
      `Unmatch ${person.name}?`,
      'Your chat will be deleted for both of you.',
      'Unmatch',
      () => matchId && run('unmatched', () => backend.unmatch(matchId)),
    );
  const block = () =>
    confirmAction(
      `Block ${person.name}?`,
      "You won't see each other on Reyva again, and your chat will be deleted. You can unblock later in My profile.",
      'Block',
      () => run('blocked', () => backend.block(me.uid, person.uid)),
    );
  const report = () =>
    reason &&
    run('reported', async () => {
      await backend.report(me.uid, person.uid, reason);
      await backend.hide(me.uid, person.uid);
    });

  const row = (label: string, onPress: () => void, danger?: boolean) => (
    <Pressable
      key={label}
      accessibilityRole="button"
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => ({
        height: s(56),
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderBottomWidth: 1,
        borderColor: colors.border,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <KitText
        style={{
          fontFamily: fonts.medium,
          fontSize: s(16),
          color: danger ? colors.pink : colors.white,
        }}
      >
        {label}
      </KitText>
      <SvgXml xml={chevronSvg.replace('#B9B0C8', colors.muted)} width={s(20)} height={s(20)} />
    </Pressable>
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={onClose}
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            backgroundColor: '#08060EB3',
          }}
        />
        <View
          style={{
            maxHeight: '92%',
            backgroundColor: colors.surface,
            borderTopLeftRadius: s(28),
            borderTopRightRadius: s(28),
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <ScrollView
            contentContainerStyle={{
              paddingHorizontal: s(24),
              paddingTop: s(12),
              paddingBottom: insets.bottom + s(28),
            }}
          >
            <View
              style={{
                alignSelf: 'center',
                width: s(42),
                height: s(5),
                borderRadius: s(3),
                backgroundColor: colors.border,
              }}
            />
            <KitText
              accessibilityRole="header"
              style={[t.title, { marginTop: s(18), fontSize: s(22), lineHeight: s(30) }]}
            >
              Hide and Report
            </KitText>
            <KitText style={[t.sub, { marginTop: s(4), fontSize: s(14), lineHeight: s(21) }]}>
              {`${person.name} won't know. Reports are reviewed by the Reyva team within 24 hours.`}
            </KitText>
            <View style={{ marginTop: s(12) }}>
              {row('Hide this profile', hide)}
              {matchId ? row('Unmatch', unmatch) : null}
              {row(`Block ${person.name}`, block, true)}
            </View>
            <Label top={20}>Report a problem</Label>
            <ChipGroup>
              {REASONS.map(([key, label]) => (
                <ToggleChip
                  key={key}
                  label={label}
                  on={reason === key}
                  onPress={() => setReason(reason === key ? undefined : key)}
                />
              ))}
            </ChipGroup>
            <View style={{ marginTop: s(24) }}>
              <ErrorText>{error}</ErrorText>
              <View style={{ marginTop: error ? s(10) : 0 }}>
                <PrimaryButton
                  label={busy ? 'Sending…' : 'Send report'}
                  onPress={report}
                  disabled={!reason || busy}
                />
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
