import { Pressable, View } from 'react-native';

import { KitText } from '@/components/kit';
import { QUICK_MEET_WHEN, WHEN_LABEL, type QuickMeetWhen } from '@/features/data';
import { useGlass } from '@/features/foryou/parts';
import { fonts, useColors, useKitScale } from '@/theme';

/** Today / Tonight / Weekend as soft glass pills (the chosen one is solid). */
export function WhenSwitch({
  value,
  onChange,
}: {
  value: QuickMeetWhen;
  onChange: (w: QuickMeetWhen) => void;
}) {
  const s = useKitScale();
  const colors = useColors();
  const g = useGlass();
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: s(8) }}>
      {QUICK_MEET_WHEN.map((w) => {
        const on = w === value;
        return (
          <Pressable
            key={w}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => onChange(w)}
            style={{
              flex: 1,
              height: s(40),
              borderRadius: s(20),
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1,
              borderColor: on ? 'transparent' : g.line,
              backgroundColor: on ? (g.light ? '#1B1142' : '#FFFFFF') : g.fill,
            }}
          >
            <KitText
              style={{
                fontFamily: on ? fonts.semiBold : fonts.medium,
                fontSize: s(13),
                color: on ? (g.light ? '#FFFFFF' : '#140E1C') : colors.white,
              }}
            >
              {WHEN_LABEL[w]}
            </KitText>
          </Pressable>
        );
      })}
    </View>
  );
}
