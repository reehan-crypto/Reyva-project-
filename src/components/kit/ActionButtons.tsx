import { BlurView } from 'expo-blur';
import { Pressable, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { gradients, useColors, useKitScale } from '@/theme';

import { GradientView } from './GradientView';
import { chatCircleSvg, heartSvg, passSvg, starSvg } from './icons';

export type ProfileAction = 'pass' | 'chat' | 'star' | 'like';

const LABELS: Record<ProfileAction, string> = {
  pass: 'Pass',
  chat: 'Chat',
  star: 'Star',
  like: 'Like',
};

/** One of the four round buttons docked at the bottom of the profile card. */
export function ActionButton({
  action,
  onPress,
  onLongPress,
}: {
  action: ProfileAction;
  onPress?: () => void;
  /** Hold (Like with a note on the heart). Looks the same; a normal tap still calls onPress. */
  onLongPress?: () => void;
}) {
  const colors = useColors();
  const s = useKitScale();
  const size = s(50);

  let content: React.ReactNode;
  if (action === 'chat') {
    // Violet circle with two white bars (the kit draws this one by hand, not as an icon).
    const bar = {
      position: 'absolute' as const,
      left: s(8),
      height: s(5),
      borderRadius: s(15),
      backgroundColor: colors.offWhite,
      boxShadow: `${s(2)}px ${s(4)}px ${s(8)}px 0px #00000014`,
    };
    content = (
      <>
        <SvgXml xml={chatCircleSvg} width={size} height={size} />
        <View style={[bar, { top: s(17), width: s(34) }]} />
        <View style={[bar, { top: s(27), width: s(20) }]} />
      </>
    );
  } else {
    const icon = action === 'pass' ? passSvg : action === 'star' ? starSvg : heartSvg;
    content = (
      <View
        style={[
          styles.round,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: action === 'star' ? colors.purple : colors.offWhite,
            boxShadow: `0px ${s(7.143)}px ${s(35.714)}px 0px #4B164C33`,
          },
        ]}
      >
        <SvgXml xml={icon} width={s(25)} height={s(25)} />
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={LABELS[action]}
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={350}
      style={({ pressed }) => ({ width: size, height: size, opacity: pressed ? 0.85 : 1 })}
    >
      {content}
    </Pressable>
  );
}

/** The frosted tray that holds pass / chat / star / like on the profile card. */
export function ActionTray({
  onAction,
  onLongAction,
}: {
  onAction?: (action: ProfileAction) => void;
  /** Hold on a button (the heart opens Like with a note). */
  onLongAction?: (action: ProfileAction) => void;
}) {
  const s = useKitScale();
  return (
    <View
      style={{
        width: s(344),
        height: s(62),
        borderRadius: s(34),
        overflow: 'hidden',
      }}
    >
      <BlurView intensity={12} tint="default" style={StyleSheet.absoluteFill} />
      <GradientView
        gradient={gradients.actionTray}
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: s(34), borderWidth: 2, borderColor: '#FFFFFF29' },
        ]}
      />
      <View
        style={{
          position: 'absolute',
          left: s(6),
          top: s(6),
          flexDirection: 'row',
          gap: s(44),
        }}
      >
        {(['pass', 'chat', 'star', 'like'] as const).map((a) => (
          <ActionButton
            key={a}
            action={a}
            onPress={() => onAction?.(a)}
            onLongPress={onLongAction ? () => onLongAction(a) : undefined}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  round: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
