import { palette } from '@sequence/design-tokens';
import type { Team } from '@sequence/game-logic';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

// Chips look the same in both themes, because the table is always felt.
export const CHIP_COLOR: Record<Team, string> = {
  1: palette.light.chipBlue,
  2: palette.light.chipGreen,
  3: palette.light.chipRed,
};

export interface TeamChipProps {
  accessibilityLabel?: string;
  locked?: boolean;
  size: number;
  style?: StyleProp<ViewStyle>;
  team: Team;
  testID?: string;
  /** Marks the locked ring, for tests and simulator flows. */
  lockTestID?: string;
}

/** Teams differ by mark as well as color; locked chips swap dashes for gold. */
export function TeamChip({
  accessibilityLabel,
  locked = false,
  lockTestID,
  size,
  style,
  team,
  testID,
}: TeamChipProps) {
  return (
    <View
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.disc,
        { backgroundColor: CHIP_COLOR[team], height: size, width: size },
        style,
      ]}
      testID={testID}
    >
      <Svg
        height="100%"
        style={StyleSheet.absoluteFill}
        viewBox="0 0 40 40"
        width="100%"
      >
        {locked ? null : (
          <Circle
            cx={20}
            cy={20}
            fill="none"
            r={15.5}
            stroke="rgba(255,255,255,0.72)"
            strokeDasharray="3.1 3"
            strokeWidth={1.6}
          />
        )}
        {team === 1 ? <Circle cx={20} cy={20} fill="#ffffff" r={6.2} /> : null}
        {team === 2 ? (
          <Path d="M20 12.6l7.8 13.6H12.2z" fill="#ffffff" />
        ) : null}
        {team === 3 ? <Path d="M20 12l8 8-8 8-8-8z" fill="#ffffff" /> : null}
      </Svg>
      {locked ? <View style={styles.lock} testID={lockTestID} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  disc: {
    borderColor: 'rgba(255,255,255,0.38)',
    borderRadius: 999,
    borderWidth: 1,
    flexShrink: 0,
  },
  lock: {
    borderColor: palette.light.gold,
    borderRadius: 999,
    borderWidth: 2,
    bottom: '7%',
    left: '7%',
    position: 'absolute',
    right: '7%',
    top: '7%',
  },
});
