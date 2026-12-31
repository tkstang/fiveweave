import { useFocusEffect } from 'expo-router';
import { StatusBar, StyleSheet } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useTheme } from '../theme/use-theme.ts';

// Pushed routes, including Credits and guest games, can cover a mounted screen.
function lightStatusBar() {
  const entry = StatusBar.pushStackEntry({ barStyle: 'light-content' });
  return () => StatusBar.popStackEntry(entry);
}

export function useFeltStatusBar() {
  useFocusEffect(lightStatusBar);
}

export function Felt() {
  const { colors } = useTheme();
  return (
    <Svg
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      height="100%"
      width="100%"
      accessibilityElementsHidden
    >
      <Defs>
        <RadialGradient id="glow" cx="50%" cy="32%" rx="65%" ry="65%">
          <Stop offset="0" stopColor={colors.felt} />
          <Stop offset="1" stopColor={colors.feltDark} />
        </RadialGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#glow)" />
    </Svg>
  );
}
