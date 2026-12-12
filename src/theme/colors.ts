// Colours: layout and roles from the dating UI kit; values switched to the Reyva brand palette (Reehan, 2026-12-12).
export const colors = {
  // Screen gradient (splash, animation, sign-in)
  violet: '#6537D4',
  purple: '#800080',

  yellow: '#FFD700', // logo mark, title text, progress-bar outline
  chipYellow: '#FFEE9D', // Bio card chips
  chipText: '#0D0543',

  white: '#F7F4FF',
  offWhite: '#F7F4FF', // buttons, cards, profile background
  black: '#000000',
  primary: '#4B164C', // kit style "Main/Primary": pass and like icons
  ctaArrowBg: '#8B2CFF', // dark square on the Start Matching button

  facebook: '#1877F2',
  googleText: '#1C001C',
  legalText: '#7E7E7E',
  heading: '#22172A', // full profile section headings
  chipBorder: '#878787',
  recommendBorder: '#DBC3E6',
  mutedText: '#767676', // Hide and Report
} as const;
