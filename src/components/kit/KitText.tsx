import { Text, type TextProps } from 'react-native';

/** Text with font scaling capped so kit layouts hold at large accessibility sizes. */
export function KitText(props: TextProps) {
  return <Text maxFontSizeMultiplier={1.3} {...props} />;
}
