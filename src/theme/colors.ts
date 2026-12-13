// Colours: layout and roles from the dating UI kit; values switched to the Reyva brand palette (Reehan, 2026-12-12).
// Two palettes with the same roles: dark (the original) and light (Reehan picked the Appearance screen, 2026-12-13).
// Roles that sit on photos or the brand gradient (offWhite, black, brand colours) are the same in both.
export const DARK = {
  // Screen gradient (splash, animation, sign-in)
  violet: '#8B2CFF', // brand violet (kit: #6537D4 role)
  magenta: '#D52CDC',
  pink: '#FF2B9D',
  night: '#08060E',
  surface: '#16111F',
  border: '#30263D',
  muted: '#B9B0C8',
  purple: '#8B2CFF', // kit purple role → brand violet

  yellow: '#FF2B9D', // kit yellow role → brand pink // logo mark, title text, progress-bar outline
  chipYellow: '#FFD6EC', // kit light-yellow chip role → light brand pink // Bio card chips
  chipText: '#0D0543',

  white: '#F7F4FF', // main text and icons on the screen background
  offWhite: '#F7F4FF', // text on photos, gradient buttons and the brand gradient (never changes)
  black: '#000000',
  primary: '#4B164C', // kit style "Main/Primary": pass and like icons
  ctaArrowBg: '#8B2CFF', // dark square on the Start Matching button

  facebook: '#1877F2',
  googleText: '#1C001C',
  legalText: '#B9B0C8', // brand muted
  // Full profile on the night background: kit roles in the brand palette.
  heading: '#F7F4FF', // section headings (kit #22172A on white)
  chipOutlineText: '#F7F4FF', // outlined chips (kit #0D0543 on white)
  chipBorder: '#B9B0C873', // kit #878787
  recommendBorder: '#30263D', // kit #DBC3E6
  mutedText: '#B9B0C8', // Hide and Report (kit #767676)
};

export type Palette = typeof DARK;

export const LIGHT: Palette = {
  ...DARK,
  night: '#FBF8FF',
  surface: '#FFFFFF',
  border: '#E8DEF5',
  muted: '#6D6380',
  white: '#1B1226',
  heading: '#1B1226',
  chipOutlineText: '#1B1226',
  chipBorder: '#6D638055',
  recommendBorder: '#E8DEF5',
  mutedText: '#6D6380',
  legalText: '#6D6380',
};

export type Scheme = 'light' | 'dark';
export const palettes: Record<Scheme, Palette> = { dark: DARK, light: LIGHT };
