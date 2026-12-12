import { StyleSheet, View } from 'react-native';

import { KitText, ScreenBackground } from '@/components/kit';
import { colors, fonts } from '@/theme';

// Temporary: the kit's sign-in screen is built in milestone 4.
export default function SignIn() {
  return (
    <ScreenBackground>
      <View style={styles.center}>
        <KitText style={styles.text}>Sign-in screen comes in the next milestone.</KitText>
      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  text: { fontFamily: fonts.medium, fontSize: 16, color: colors.white, textAlign: 'center' },
});
