import { View } from 'react-native';

import { fonts, gradients, useColors, useKitScale } from '@/theme';

import { Chip } from './Chip';
import { GradientView } from './GradientView';
import { KitText } from './KitText';

/** The purple Bio card under the profile photo: heading, bio text and yellow chips. */
export function BioCard({ bio, tags }: { bio: string; tags: string[] }) {
  const colors = useColors();
  const s = useKitScale();
  return (
    <GradientView
      gradient={gradients.bioCard}
      style={{
        width: s(372),
        minHeight: s(146),
        borderRadius: s(25),
        paddingTop: s(16),
        paddingHorizontal: s(16),
        paddingBottom: s(12),
      }}
    >
      <KitText
        style={{
          fontFamily: fonts.semiBold,
          fontSize: s(14),
          lineHeight: s(21),
          color: colors.offWhite,
        }}
      >
        Bio
      </KitText>
      <KitText
        style={{
          fontFamily: fonts.regular,
          fontSize: s(12),
          lineHeight: s(18),
          color: colors.offWhite,
          width: s(340),
          minHeight: s(54),
        }}
      >
        {bio}
      </KitText>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: s(12),
          marginTop: s(13),
          marginLeft: s(-4),
        }}
      >
        {tags.map((t) => (
          <Chip key={t} label={t} variant="bio" />
        ))}
      </View>
    </GradientView>
  );
}
