// Colours taken from the dating UI kit (Figma, read-only). Do not use the brand kit's palette.
export const colors = {
  // Screen gradient (splash, animation, sign-in)
  violet: '#6537D4',
  purple: '#800080',

  yellow: '#FFD700', // logo mark, title text, progress-bar outline
  chipYellow: '#FFEE9D', // Bio card chips
  chipText: '#0D0543',

  white: '#FFFFFF',
  offWhite: '#FDFDFD', // buttons, cards, profile background
  black: '#000000',
  primary: '#4B164C', // kit style "Main/Primary": pass and like icons
  ctaArrowBg: '#4A004A', // dark square on the Start Matching button

  facebook: '#1877F2',
  googleText: '#1C001C',
  legalText: '#7E7E7E',
  heading: '#22172A', // full profile section headings
  chipBorder: '#878787',
  recommendBorder: '#DBC3E6',
  mutedText: '#767676', // Hide and Report
} as const;
