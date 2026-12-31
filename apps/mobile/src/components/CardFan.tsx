import type { Card } from '@sequence/game-logic';
import { StyleSheet, View } from 'react-native';

import { CardFace } from '../game/cards/CardFace.tsx';
import { TeamChip } from '../game/GameBoard/TeamChip.tsx';
import { nativeShadow } from '../theme/native-tokens.ts';
import { useTheme } from '../theme/use-theme.ts';

const CARDS: Card[] = [
  { rank: '9', suit: 'C' },
  { rank: 'Q', suit: 'H' },
  { rank: 'A', suit: 'S' },
  { rank: 'K', suit: 'D' },
  { rank: '5', suit: 'S' },
];
const width = 74;
const middle = (CARDS.length - 1) / 2;

export function CardFan() {
  const { colors } = useTheme();

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[styles.hand, { borderBottomColor: colors.feltLine }]}
    >
      {CARDS.map((card, index) => {
        const offset = index - middle;
        return (
          <View
            key={`${card.rank}${card.suit}`}
            style={[
              nativeShadow.raised,
              {
                marginHorizontal: -width * 0.21,
                transform: [
                  { translateY: offset * offset * width * 0.06 },
                  { rotate: `${offset * 13}deg` },
                ],
              },
            ]}
          >
            <CardFace card={card} size={width} style={styles.face} />
          </View>
        );
      })}
      <TeamChip team={2} size={30} style={[styles.chip, { left: '25%' }]} />
      <TeamChip team={1} size={30} style={[styles.chip, { left: '64%' }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  hand: {
    alignSelf: 'stretch',
    borderBottomWidth: 1,
    flexDirection: 'row',
    height: 104,
    justifyContent: 'center',
    overflow: 'hidden',
    paddingTop: 8,
  },
  face: {
    borderRadius: 4,
  },
  chip: {
    position: 'absolute',
    top: 64,
  },
});
