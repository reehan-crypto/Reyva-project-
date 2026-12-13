import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SystemUI from 'expo-system-ui';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useColorScheme } from 'react-native';

import { type Appearance, DEFAULT_APPEARANCE, isAppearance, resolveScheme } from './appearance';
import { type Palette, palettes, type Scheme } from './colors';
import { type Gradients, gradientSets } from './gradients';

const KEY = 'reyva.appearance';

type Theme = {
  scheme: Scheme;
  colors: Palette;
  gradients: Gradients;
  appearance: Appearance;
  setAppearance: (a: Appearance) => void;
};

const ThemeContext = createContext<Theme>({
  scheme: 'dark',
  colors: palettes.dark,
  gradients: gradientSets.dark,
  appearance: DEFAULT_APPEARANCE,
  setAppearance: () => {},
});

/**
 * Light / Dark / Same as phone, kept on the phone (not in the profile), applied at once.
 * Children render only once the saved choice is read, so nobody sees a flash of the wrong theme.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const phone = useColorScheme();
  const [appearance, setState] = useState<Appearance | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .catch(() => null)
      .then((v) => setState(isAppearance(v) ? v : DEFAULT_APPEARANCE));
  }, []);

  const setAppearance = useCallback((a: Appearance) => {
    setState(a);
    AsyncStorage.setItem(KEY, a).catch(() => {});
  }, []);

  const scheme = resolveScheme(appearance ?? DEFAULT_APPEARANCE, phone);

  useEffect(() => {
    // The window behind the app (seen during keyboard and screen transitions).
    SystemUI.setBackgroundColorAsync(palettes[scheme].night).catch(() => {});
  }, [scheme]);

  const value = useMemo(
    () => ({
      scheme,
      colors: palettes[scheme],
      gradients: gradientSets[scheme],
      appearance: appearance ?? DEFAULT_APPEARANCE,
      setAppearance,
    }),
    [scheme, appearance, setAppearance],
  );

  if (appearance === null) return null;
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
export const useColors = () => useContext(ThemeContext).colors;
export const useGradients = () => useContext(ThemeContext).gradients;

/**
 * Theme-aware StyleSheets: `const useStyles = themed((colors) => StyleSheet.create({...}))`,
 * then `const styles = useStyles()` in the component. Each scheme's styles are built once.
 */
export function themed<T>(make: (colors: Palette, gradients: Gradients) => T): () => T {
  const cache: Partial<Record<Scheme, T>> = {};
  return function useThemedStyles() {
    const { scheme } = useContext(ThemeContext);
    return (cache[scheme] ??= make(palettes[scheme], gradientSets[scheme]));
  };
}
