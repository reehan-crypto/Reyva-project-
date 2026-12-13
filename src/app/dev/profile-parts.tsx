import { ScrollView, View } from 'react-native';

import {
  ActionTray,
  BioCard,
  Chip,
  ChipGroup,
  KitText,
  ProgressBars,
  TabBar,
} from '@/components/kit';
import { fonts, useColors, useKitScale } from '@/theme';

export default function ProfileParts() {
  const colors = useColors();
  const s = useKitScale();
  return (
    <View style={{ flex: 1, backgroundColor: colors.offWhite }}>
      <ScrollView>
        <View style={{ height: s(1500) }}>
          {/* Stand-in for the photo so the tray and bars sit on a dark surface. */}
          <View
            style={{
              position: 'absolute',
              left: s(20),
              top: s(26),
              width: s(372),
              height: s(634),
              backgroundColor: '#0E5560',
              borderTopLeftRadius: s(20),
              borderTopRightRadius: s(20),
              borderBottomLeftRadius: s(40),
              borderBottomRightRadius: s(40),
            }}
          />
          <View style={{ position: 'absolute', left: s(45), top: s(36) }}>
            <ProgressBars count={3} active={0} />
          </View>
          <View style={{ position: 'absolute', left: s(34), top: s(584) }}>
            <ActionTray />
          </View>
          <View style={{ position: 'absolute', left: s(20), top: s(680) }}>
            <BioCard
              bio="Lover of cold coffee, deep convos, and spontaneous weekend trips, If you can beat me at Uno, you win my heart"
              tags={['coffee', 'cats', 'R&B']}
            />
          </View>
          <View style={{ position: 'absolute', left: s(20), top: s(858), width: s(372) }}>
            <KitText
              style={{
                fontFamily: fonts.semiBold,
                fontSize: s(18),
                lineHeight: s(27),
                color: colors.heading,
              }}
            >
              My Interest
            </KitText>
            <View style={{ marginTop: s(8) }}>
              <ChipGroup>
                <Chip label="coffee" variant="selected" />
                <Chip label="Dogs" />
                <Chip label="Cats" variant="selected" />
                <Chip label="Cafe hopping" />
                <Chip label="Arts & Crafts" />
                <Chip label="R&B" variant="selected" />
                <Chip label="Traveling" />
              </ChipGroup>
            </View>
          </View>
        </View>
      </ScrollView>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
        <TabBar active="home" />
      </View>
    </View>
  );
}
