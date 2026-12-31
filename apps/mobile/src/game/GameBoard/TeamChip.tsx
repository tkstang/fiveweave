import type { Team } from '@sequence/game-logic';
import type { ImageSourcePropType, StyleProp, ViewStyle } from 'react-native';
import { Image, StyleSheet, View } from 'react-native';

// Literal asset paths let Metro bundle the same artwork the web table uses.
const chips: Record<
  Team,
  { play: ImageSourcePropType; locked: ImageSourcePropType }
> = {
  1: {
    play: require('../../../../../assets/chips/blue.png'),
    locked: require('../../../../../assets/chips/blue-locked.png'),
  },
  2: {
    play: require('../../../../../assets/chips/green.png'),
    locked: require('../../../../../assets/chips/green-locked.png'),
  },
  3: {
    play: require('../../../../../assets/chips/red.png'),
    locked: require('../../../../../assets/chips/red-locked.png'),
  },
};

export interface TeamChipProps {
  locked?: boolean;
  size: number;
  style?: StyleProp<ViewStyle>;
  team: Team;
  testID?: string;
  lockTestID?: string;
}

/** The parent cell or player announces ownership. The gold ring is in the art. */
export function TeamChip({
  locked = false,
  lockTestID,
  size,
  style,
  team,
  testID,
}: TeamChipProps) {
  return (
    <View
      pointerEvents="none"
      style={[styles.disc, { height: size, width: size }, style]}
      testID={locked ? lockTestID : undefined}
    >
      <Image
        accessible={false}
        source={locked ? chips[team].locked : chips[team].play}
        style={styles.image}
        testID={testID}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  disc: {
    borderRadius: 999,
    flexShrink: 0,
    boxShadow: '0 1.3px 1.5px rgba(10,21,19,0.55)',
  },
  image: { height: '100%', width: '100%' },
});
