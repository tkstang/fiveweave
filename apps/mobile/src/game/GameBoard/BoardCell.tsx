import { boardFace } from '@sequence/client-state';
import { palette } from '@sequence/design-tokens';
import type { Position, Rank, Suit, Team } from '@sequence/game-logic';
import { isCorner, parseBoardCell } from '@sequence/game-logic';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { testId } from '../../test/test-ids.ts';
import { CardFace } from '../cards/CardFace.tsx';
import { GameIcon } from '../GameIcon.tsx';
import { TeamChip } from './TeamChip.tsx';

export type BoardCellSpotlight = 'dimmed' | 'none' | 'target';

export interface BoardCellProps {
  cellHeight: number;
  cellWidth: number;
  chip?: Team;
  disabled?: boolean;
  largeFace?: boolean;
  faceRotation?: number;
  lockedBy?: number;
  onPress?: (position: Position) => void;
  onRender?: (position: Position) => void;
  position: Position;
  spotlight?: BoardCellSpotlight;
}

function BoardCellImpl({
  cellHeight,
  cellWidth,
  chip,
  disabled = false,
  largeFace,
  faceRotation = 0,
  lockedBy,
  onPress,
  onRender,
  position,
  spotlight = 'none',
}: BoardCellProps) {
  onRender?.(position);

  const corner = isCorner(position);
  const face =
    largeFace && !corner ? boardFace(cardForPosition(position)) : null;
  const quarterTurn = faceRotation % 180 !== 0;
  // The small index above a chip has the opposite aspect ratio to a free cell.
  const stacked = chip ? quarterTurn : !quarterTurn;
  const faceSize = Math.floor(
    chip ? cellWidth * 0.3 : Math.min(cellWidth * 0.59, (cellHeight - 4) / 2.2),
  );
  const cellTestId = testId('board', 'cell', position);
  const interactive = onPress !== undefined;
  const target = spotlight === 'target';
  const cellLabel = corner ? 'wild corner' : `${position.slice(1)} board cell`;
  const chipLabel = chip
    ? `, team ${chip} chip${lockedBy === undefined ? '' : ' locked'}`
    : '';
  const chipSize = Math.floor(cellWidth * 0.82);

  return (
    <Pressable
      accessibilityLabel={cellLabel + chipLabel}
      accessibilityRole={interactive ? 'button' : undefined}
      accessibilityState={{ disabled: interactive ? disabled : undefined }}
      disabled={!interactive || disabled}
      onPress={interactive ? () => onPress(position) : undefined}
      style={[
        styles.root,
        {
          height: cellHeight,
          width: cellWidth,
        },
        corner || face ? styles.tile : null,
        chip ? styles.taken : null,
        target ? styles.target : null,
      ]}
      testID={cellTestId}
    >
      {corner ? (
        <View testID={`${cellTestId}.wild`}>
          <GameIcon
            color="#204a3f"
            name="star"
            size={Math.round(cellWidth * 0.5)}
          />
        </View>
      ) : face ? (
        <View
          pointerEvents="none"
          style={chip ? [styles.index, { height: faceSize + 2 }] : null}
        >
          <Text
            accessible={false}
            allowFontScaling={false}
            style={[
              styles.face,
              {
                width: quarterTurn && !chip ? cellHeight - 2 : cellWidth - 2,
                // iOS lays out text before rotating it. Give the two lines
                // their full height inside the narrow strip above a chip.
                height: chip && quarterTurn ? 2 * (faceSize + 1) : undefined,
                transform: [{ rotate: `${-faceRotation}deg` }],
                fontSize: faceSize,
                lineHeight: faceSize + 1,
                color: face.red
                  ? target
                    ? '#781d19'
                    : palette.light.boardRed
                  : palette.light.boardInk,
              },
            ]}
            testID={`${cellTestId}.symbols`}
          >{`${face.rank}${stacked ? '\n' : ''}${face.suit}`}</Text>
        </View>
      ) : (
        <CardFace
          card={cardForPosition(position)}
          size={cellWidth - 2}
          style={chip ? styles.takenCard : undefined}
          testID={`${cellTestId}.card`}
        />
      )}

      {target ? (
        <View
          pointerEvents="none"
          style={[
            styles.targetEdge,
            // Gold over a full card, leaving its rank and suit readable.
            face || corner || chip ? null : styles.targetWash,
          ]}
          testID={`${cellTestId}.spotlight.target`}
        />
      ) : null}

      {chip ? (
        <TeamChip
          locked={lockedBy !== undefined}
          lockTestID={`${cellTestId}.lock`}
          size={chipSize}
          style={[
            styles.chip,
            {
              left: (cellWidth - 2 - chipSize) / 2,
              // Keep the pressed five upright with the large rank and suit.
              transform: [{ rotate: `${-faceRotation}deg` }],
              // Sit below the small rank and suit in the large view.
              top: (cellHeight - 2) * (face ? 0.62 : 0.5) - chipSize / 2,
            },
          ]}
          team={chip}
          testID={`${cellTestId}.chip`}
        />
      ) : null}

      {spotlight === 'dimmed' && !largeFace && !chip ? (
        <View
          pointerEvents="none"
          style={styles.spotlightDim}
          testID={`${cellTestId}.spotlight.dim`}
        />
      ) : null}
    </Pressable>
  );
}

function cardForPosition(position: Position): { rank: Rank; suit: Suit } {
  const parsed = parseBoardCell(position);
  if (parsed.kind === 'corner') {
    throw new Error(`cannot render a card face for corner ${position}`);
  }
  return { rank: parsed.rank, suit: parsed.suit };
}

export const BoardCell = memo(
  BoardCellImpl,
  (previous, next) =>
    previous.cellHeight === next.cellHeight &&
    previous.cellWidth === next.cellWidth &&
    previous.chip === next.chip &&
    previous.disabled === next.disabled &&
    previous.largeFace === next.largeFace &&
    previous.faceRotation === next.faceRotation &&
    previous.lockedBy === next.lockedBy &&
    previous.onPress === next.onPress &&
    previous.onRender === next.onRender &&
    previous.position === next.position &&
    previous.spotlight === next.spotlight,
);
BoardCell.displayName = 'BoardCell';

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    backgroundColor: palette.light.boardPaper,
    // The well shows between cells.
    borderColor: '#092d26',
    borderRadius: 4,
    borderWidth: 1,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  face: { fontWeight: '700', textAlign: 'center' },
  index: {
    position: 'absolute',
    top: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  // Corners are cream too, so gold always means a space you can play.
  tile: { backgroundColor: '#efe8d5' },
  taken: { backgroundColor: '#bdc7b3' },
  takenCard: { opacity: 0.45 },
  target: { backgroundColor: '#ffdb6c', borderColor: '#ffdc64' },
  targetEdge: {
    borderColor: '#372408',
    borderRadius: 3,
    borderWidth: 1.5,
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  targetWash: { backgroundColor: 'rgba(255,204,37,0.46)' },
  chip: { position: 'absolute' },
  // Quiet the busy full cards a little. Every rank and chip stays readable.
  spotlightDim: {
    backgroundColor: 'rgba(38,30,12,0.17)',
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
});
