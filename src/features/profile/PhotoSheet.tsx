import { Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import { GradientView, KitText } from '@/components/kit';
import { PrimaryButton, TextButton } from '@/features/auth/parts';
import { fonts, gradients, useColors, useKitScale } from '@/theme';

const plusSvg =
  '<svg width="36" height="36" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 5v14M5 12h14" stroke="#F7F4FF" stroke-width="2.4" stroke-linecap="round"/></svg>';

/**
 * Shown on the first Like by someone without a photo (approved mockup, Reehan 2026-12-13). The
 * like is kept and sent once they add one.
 */
export function PhotoSheet({
  visible,
  onAddPhotos,
  onClose,
}: {
  visible: boolean;
  onAddPhotos: () => void;
  onClose: () => void;
}) {
  const colors = useColors();
  const s = useKitScale();
  const insets = useSafeAreaInsets();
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
            backgroundColor: colors.surface,
            borderTopLeftRadius: s(28),
            borderTopRightRadius: s(28),
            borderWidth: 1,
            borderColor: colors.border,
            paddingHorizontal: s(24),
            paddingTop: s(12),
            paddingBottom: insets.bottom + s(28),
            alignItems: 'center',
          }}
        >
          <View
            style={{
              width: s(42),
              height: s(5),
              borderRadius: s(3),
              backgroundColor: colors.border,
            }}
          />
          <GradientView
            gradient={gradients.tagline}
            style={{
              marginTop: s(24),
              width: s(84),
              height: s(84),
              borderRadius: s(42),
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <View>
              <SvgXml xml={plusSvg} width={s(36)} height={s(36)} />
            </View>
          </GradientView>
          <KitText
            accessibilityRole="header"
            style={{
              marginTop: s(18),
              fontFamily: fonts.bold,
              fontSize: s(22),
              lineHeight: s(30),
              color: colors.white,
              textAlign: 'center',
            }}
          >
            Add a photo to start matching
          </KitText>
          <KitText
            style={{
              marginTop: s(6),
              fontFamily: fonts.regular,
              fontSize: s(14),
              lineHeight: s(21),
              color: colors.muted,
              textAlign: 'center',
            }}
          >
            {
              "People can only like you back once they can see you. Your like is kept for when you're done."
            }
          </KitText>
          <View style={{ alignSelf: 'stretch', marginTop: s(24) }}>
            <PrimaryButton label="Add photos" onPress={onAddPhotos} />
          </View>
          <View style={{ marginTop: s(8) }}>
            <TextButton label="Keep looking around" onPress={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  );
}
