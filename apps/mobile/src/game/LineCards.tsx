import { boardFace } from '@sequence/client-state';
import { palette } from '@sequence/design-tokens';
import { parseBoardCell, type Position } from '@sequence/game-logic';
import { StyleSheet, View } from 'react-native';

import { Text } from '../components/Text.tsx';

// The caller supplies a single spoken label for the whole line.
export function LineCards({ cells }: { cells: readonly Position[] }) {
  return (
    <View style={styles.row} accessibilityElementsHidden>
      {cells.map((cell) => {
        const card = parseBoardCell(cell);
        const face = card.kind === 'card' ? boardFace(card) : null;
        return (
          <Text
            adjustsFontSizeToFit
            numberOfLines={1}
            key={cell}
            style={[styles.tile, face?.red && styles.red]}
          >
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
    flexShrink: 1,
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
    flexShrink: 1,
    width: 46,
    overflow: 'hidden',
    paddingHorizontal: 3,
    paddingVertical: 5,
    textAlign: 'center',
  },
  red: { color: palette.light.boardRed },
});
