import { Redirect, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { CtaButton, KitText, ScreenBackground } from '@/components/kit';
import { auth, useAuth } from '@/features/auth';
import { colors, fonts } from '@/theme';

// Temporary landing for signed-in users: the profile card comes in milestone 5.
export default function Home() {
  const router = useRouter();
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Redirect href="/sign-in" />;
  return (
    <ScreenBackground>
      <View style={styles.center}>
        <KitText style={styles.title}>{"You're signed in"}</KitText>
        <KitText style={styles.text}>
          {`Signed in with ${user.provider}${user.phoneNumber ? ` (${user.phoneNumber})` : ''}.\nThe profile card comes in the next milestone.`}
        </KitText>
        <CtaButton
          label="Sign out"
          onPress={async () => {
            await auth.signOut();
            router.replace('/sign-in');
          }}
        />
      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 20 },
  title: { fontFamily: fonts.bold, fontSize: 26, color: colors.white },
  text: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.muted,
    textAlign: 'center',
  },
});
