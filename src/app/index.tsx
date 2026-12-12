import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

// Temporary start screen for milestone 1 (project setup). It mirrors the native
// launch screen and is replaced by the kit's intro animation in milestone 3.
export default function Index() {
  return (
    <View style={styles.container}>
      <Image
        source={require('../../assets/images/splash-icon.png')}
        style={styles.icon}
        accessibilityLabel="Reyva"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#721CAA',
  },
  icon: {
    width: 120,
    height: 120,
  },
});
