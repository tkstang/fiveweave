import { boardFace } from '@sequence/client-state';
import { palette } from '@sequence/design-tokens';
import { parseBoardCell, type Position } from '@sequence/game-logic';
import { StyleSheet, Text, View } from 'react-native';

const suits = { C: 'clubs', D: 'diamonds', H: 'hearts', S: 'spades' };
const ranks: Record<string, string> = {
  A: 'ace',
  K: 'king',
  Q: 'queen',
  T: '10',
};

export function describePosition(position: Position) {
  const card = parseBoardCell(position);
  if (card.kind === 'corner') return 'wild corner';
  return `${ranks[card.rank] ?? card.rank} of ${suits[card.suit]}`;
}

// The caller supplies a single spoken label for the whole line.
export function LineCards({ cells }: { cells: readonly Position[] }) {
  return (
    <View style={styles.row} accessibilityElementsHidden>
      {cells.map((cell) => {
        const card = parseBoardCell(cell);
        const face = card.kind === 'card' ? boardFace(card) : null;
        return (
          <Text key={cell} style={[styles.tile, face?.red && styles.red]}>
            {face ? `${face.rank}${face.suit}` : '★'}
          </Text>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    maxWidth: '100%',
  },
  tile: {
    backgroundColor: palette.light.boardPaper,
    borderColor: palette.light.border,
    borderRadius: 5,
    borderWidth: StyleSheet.hairlineWidth,
    color: palette.light.boardInk,
    fontSize: 16,
    fontWeight: '700',
    minWidth: 36,
    overflow: 'hidden',
    paddingHorizontal: 3,
    paddingVertical: 5,
    textAlign: 'center',
  },
  red: { color: palette.light.boardRed },
});
