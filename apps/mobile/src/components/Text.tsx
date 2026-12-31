import { createContext, useContext } from 'react';
import { Text as NativeText, type TextProps } from 'react-native';

export const FontScaleContext = createContext(1);

// On iOS a live Dynamic Type change can draw new glyphs in the old bounds.
// Recreate only the native label so forms, controls and game state stay intact.
export function Text(props: TextProps) {
  const fontScale = useContext(FontScaleContext);
  return <NativeText key={fontScale} {...props} />;
}
