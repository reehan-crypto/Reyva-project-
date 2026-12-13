import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { GradientView } from '@/components/kit';
import { gradients } from '@/theme';

const tickSvg =
  '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="m6 12.5 4 4 8-9" stroke="#F7F4FF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** The verified tick (approved mockup, Reehan 2026-12-13): brand gradient circle, white check. */
export function VerifiedTick({ size }: { size: number }) {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Verified">
      <GradientView
        gradient={gradients.tagline}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View>
          <SvgXml xml={tickSvg} width={size * 0.66} height={size * 0.66} />
        </View>
      </GradientView>
    </View>
  );
}

/** A name with the tick after it when the person is verified. */
export function NameTick({
  verified,
  size,
  gap,
  children,
}: {
  verified?: boolean;
  size: number;
  gap: number;
  children: React.ReactNode;
}) {
  if (!verified) return <>{children}</>;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap, flexShrink: 1 }}>
      {children}
      <VerifiedTick size={size} />
    </View>
  );
}
