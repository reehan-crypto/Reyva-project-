import { useWindowDimensions } from 'react-native';

// Every kit frame is 412 × 917. Sizes are written in kit units and scaled to the
// device width, so a 412-wide phone shows the kit 1:1.
export const KIT_WIDTH = 412;
export const KIT_HEIGHT = 917;

export function useKitScale() {
  const { width } = useWindowDimensions();
  const k = width / KIT_WIDTH;
  return (value: number) => value * k;
}
