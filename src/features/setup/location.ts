import * as Location from 'expo-location';
import { Platform } from 'react-native';

import { backend, type CoarseLocation } from '@/features/data';
import { DEMO_HOME } from '@/features/data/demoData';

/**
 * Asks for location and returns it rounded to about 1 km, with the area's name. Returns null
 * when permission is refused. The web preview always uses Malé so the sample people are nearby.
 */
export async function getCoarseLocation(): Promise<CoarseLocation | null> {
  if (Platform.OS === 'web' && backend.mode === 'demo') return DEMO_HOME;
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') return null;
  const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  const lat = Math.round(pos.coords.latitude * 100) / 100;
  const lng = Math.round(pos.coords.longitude * 100) / 100;
  let place = '';
  try {
    const [a] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
    place = a?.district || a?.city || a?.subregion || a?.region || '';
  } catch {
    // The distance still works without a place name.
  }
  return { lat, lng, place };
}
