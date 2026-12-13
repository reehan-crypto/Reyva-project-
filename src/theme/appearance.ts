import type { Scheme } from './colors';

/** What someone picked on the Appearance screen. */
export type Appearance = 'light' | 'dark' | 'system';

export const APPEARANCES: { value: Appearance; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'Same as phone' },
];

/** Reyva starts dark, as it always has; people opt in to light or to following the phone. */
export const DEFAULT_APPEARANCE: Appearance = 'dark';

export function isAppearance(v: unknown): v is Appearance {
  return v === 'light' || v === 'dark' || v === 'system';
}

/** The scheme to draw: the phone's setting only counts for "Same as phone". */
export function resolveScheme(pref: Appearance, phone: string | null | undefined): Scheme {
  if (pref === 'system') return phone === 'light' ? 'light' : 'dark';
  return pref;
}

export function appearanceLabel(pref: Appearance): string {
  return APPEARANCES.find((a) => a.value === pref)?.label ?? 'Dark';
}
