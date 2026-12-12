// Poppins is the UI kit's typeface. The font files in assets/fonts are named after
// their PostScript names, so the same family name works on iOS and Android.
export const fonts = {
  regular: 'Poppins-Regular',
  medium: 'Poppins-Medium',
  semiBold: 'Poppins-SemiBold',
  bold: 'Poppins-Bold',
  black: 'Poppins-Black',
} as const;

// Used on web, where the expo-font config plugin does not embed fonts.
export const fontFiles = {
  [fonts.regular]: require('../../assets/fonts/Poppins-Regular.ttf'),
  [fonts.medium]: require('../../assets/fonts/Poppins-Medium.ttf'),
  [fonts.semiBold]: require('../../assets/fonts/Poppins-SemiBold.ttf'),
  [fonts.bold]: require('../../assets/fonts/Poppins-Bold.ttf'),
  [fonts.black]: require('../../assets/fonts/Poppins-Black.ttf'),
};
