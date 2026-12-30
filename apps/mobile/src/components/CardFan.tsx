import type { Card } from '@sequence/game-logic';
import { StyleSheet, View } from 'react-native';

import { CardFace } from '../game/cards/CardFace.tsx';
import { nativeShadow } from '../theme/native-tokens.ts';
import { useTheme } from '../theme/use-theme.ts';

const CARDS: Card[] = [
  { rank: '9', suit: 'C' },
  { rank: 'Q', suit: 'H' },
  { rank: 'A', suit: 'S' },
  { rank: 'K', suit: 'D' },
  { rank: '5', suit: 'S' },
];
const PAIR: Card[] = [
  { rank: 'A', suit: 'S' },
  { rank: 'Q', suit: 'H' },
];

/** Decorative cards. `pair` fits a screen header; `hand` leads a felt panel. */
export function CardFan({ variant = 'hand' }: { variant?: 'hand' | 'pair' }) {
  const { colors } = useTheme();
  const hand = variant === 'hand';
  const cards = hand ? CARDS : PAIR;
  const width = hand ? 74 : 32;
  const middle = (cards.length - 1) / 2;

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={
        hand
          ? [styles.hand, { borderBottomColor: colors.feltLine }]
          : styles.pair
      }
    >
      {cards.map((card, index) => {
        const offset = index - middle;
        return (
          <View
            key={`${card.rank}${card.suit}`}
            style={[
              nativeShadow.raised,
              {
                marginHorizontal: -width * 0.21,
                transform: [
                  { translateY: hand ? offset * offset * width * 0.06 : 0 },
                  { rotate: `${offset * (hand ? 13 : 20)}deg` },
                ],
              },
            ]}
          >
            <CardFace card={card} size={width} style={styles.face} />
          </View>
        );
      })}
      {hand ? (
        <>
          <Chip color={colors.teamGreen} left="25%" />
          <Chip color={colors.teamBlue} left="64%" />
        </>
      ) : null}
    </View>
  );
}

function Chip({ color, left }: { color: string; left: `${number}%` }) {
  return (
    <View style={[styles.chip, { backgroundColor: color, left }]}>
      <View style={styles.chipRing} />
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
  pair: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  face: {
    borderRadius: 4,
  },
  chip: {
    alignItems: 'center',
    borderRadius: 15,
    height: 30,
    justifyContent: 'center',
    position: 'absolute',
    top: 64,
    width: 30,
  },
  chipRing: {
    borderColor: 'rgba(255,246,226,0.75)',
    borderRadius: 10,
    borderStyle: 'dashed',
    borderWidth: 1,
    height: 20,
    width: 20,
  },
});
