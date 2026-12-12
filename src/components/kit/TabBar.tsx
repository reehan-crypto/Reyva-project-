import { Image } from 'expo-image';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import { colors, useKitScale } from '@/theme';

import { tabChatSvg, tabExploreSvg, tabMatchesSvg, tabProfileSvg } from './icons';

export type TabKey = 'home' | 'explore' | 'matches' | 'chat' | 'profile';

const TABS: { key: TabKey; label: string; size: number }[] = [
  { key: 'home', label: 'Home', size: 24 },
  { key: 'explore', label: 'Explore', size: 30 },
  { key: 'matches', label: 'Matches', size: 30 },
  { key: 'chat', label: 'Chat', size: 30 },
  { key: 'profile', label: 'My profile', size: 30.5 },
];
const GAP = 46;
const ROW_WIDTH = TABS.reduce((w, t) => w + t.size, 0) + GAP * (TABS.length - 1);
const ROW_LEFT = (412 - ROW_WIDTH) / 2;

/** The kit's five-icon bottom tab bar with the purple indicator over the active tab. */
export function TabBar({ active, onPress }: { active: TabKey; onPress?: (tab: TabKey) => void }) {
  const s = useKitScale();
  const insets = useSafeAreaInsets();
  const activeIndex = TABS.findIndex((t) => t.key === active);
  const activeCenter =
    ROW_LEFT +
    TABS.slice(0, activeIndex).reduce((w, t) => w + t.size + GAP, 0) +
    TABS[activeIndex].size / 2;

  return (
    <View style={{ height: s(73) + insets.bottom }} accessibilityRole="tablist">
      {/* Background export includes its shadow: 504 × 165 around the 412 × 73 bar. */}
      <Image
        source={require('../../../assets/kit/kit-tab-bar-bg.png')}
        style={{ position: 'absolute', left: s(-46), top: s(-46), width: s(504), height: s(165) }}
      />
      {insets.bottom > 0 && (
        <View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: s(73),
            height: insets.bottom,
            backgroundColor: colors.white,
          }}
        />
      )}
      <View
        style={{
          position: 'absolute',
          top: s(-2),
          left: s(activeCenter - 21),
          width: s(42),
          height: s(7),
          borderRadius: s(5),
          backgroundColor: colors.purple,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: s(16),
          left: s(ROW_LEFT),
          flexDirection: 'row',
          alignItems: 'center',
          gap: s(GAP),
        }}
      >
        {TABS.map((t) => (
          <Pressable
            key={t.key}
            accessibilityRole="tab"
            accessibilityLabel={t.label}
            accessibilityState={{ selected: t.key === active }}
            hitSlop={s(14)}
            onPress={() => onPress?.(t.key)}
          >
            {t.key === 'home' ? <HomeIcon /> : <TabIcon tab={t.key} size={t.size} />}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function TabIcon({ tab, size }: { tab: Exclude<TabKey, 'home'>; size: number }) {
  const s = useKitScale();
  const xml = {
    explore: tabExploreSvg,
    matches: tabMatchesSvg,
    chat: tabChatSvg,
    profile: tabProfileSvg,
  }[tab];
  return <SvgXml xml={xml} width={s(size)} height={s(size)} />;
}

/** The home icon is the kit's logo mark drawn in black (three rounded blocks). */
function HomeIcon() {
  const s = useKitScale();
  const r = s(1.765);
  const block = s(10.909);
  return (
    <View style={{ width: s(24), height: s(24) }}>
      <View
        style={{
          position: 'absolute',
          left: s(13.09),
          top: 0,
          width: block,
          height: s(24),
          backgroundColor: colors.black,
          borderTopRightRadius: r,
          borderBottomRightRadius: r,
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: block,
          height: block,
          backgroundColor: colors.black,
          borderTopLeftRadius: r,
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: 0,
          top: s(13.09),
          width: block,
          height: block,
          backgroundColor: colors.black,
          borderBottomLeftRadius: r,
        }}
      />
    </View>
  );
}
