import { describeCard, type SnapshotBoardCell } from '@sequence/client-state';
import { palette } from '@sequence/design-tokens';
import type { Board, Card, GameMode, Position } from '@sequence/game-logic';
import { findDeadCards } from '@sequence/game-logic';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  Gesture,
  GestureDetector,
  type PanGesture,
} from 'react-native-gesture-handler';

import { Text } from '../../components/Text.tsx';
import { testId } from '../../test/test-ids.ts';
import { useTheme } from '../../theme/use-theme.ts';
import { CardFace } from '../cards/CardFace.tsx';

// Reserve the full fan, including the selected lift above it and the
// rotated corners extending below the untransformed buttons.
export const HAND_HEIGHT = 150;
const CARD_WIDTH = 72;
const BUTTON_WIDTH = CARD_WIDTH + 6; // Both edges have 2 pt padding and a 1 pt border.

export interface CardHandProps {
  board: Readonly<Record<Position, SnapshotBoardCell | undefined>>;
  defaultSelectedIndex?: number | null;
  disabled?: boolean;
  dragGesture?: PanGesture;
  hand: readonly Card[];
  mode: GameMode;
  onSelectionChange?: (card: Card | null, index: number | null) => void;
  onTurnInDeadCard?: (card: Card, index: number) => void;
  selectedIndex?: number | null;
}

export function CardHand({
  board,
  defaultSelectedIndex = null,
  disabled = false,
  dragGesture,
  hand,
  mode,
  onSelectionChange,
  onTurnInDeadCard,
  selectedIndex,
}: CardHandProps) {
  const { colors } = useTheme();
  const [internalSelectedIndex, setInternalSelectedIndex] = useState<
    number | null
  >(defaultSelectedIndex);
  const [fanWidth, setFanWidth] = useState(0);
  // Reserve two extra points for the selected card's thicker border.
  const overlap =
    hand.length > 1
      ? Math.max(
          10,
          (BUTTON_WIDTH * hand.length + 2 - fanWidth) / (hand.length - 1),
        )
      : 0;
  const controlled = selectedIndex !== undefined;
  const activeSelectedIndex = controlled
    ? selectedIndex
    : internalSelectedIndex;
  // Keep the native button mounted across selection changes for VoiceOver.
  // Gesture Handler mutates the attached pan in place. Rebuild the inactive
  // pans when selection changes so a deselected card cannot keep its callbacks.
  const gestures = useMemo(
    () =>
      dragGesture
        ? hand.map((_, index) =>
            index === activeSelectedIndex && !disabled
              ? dragGesture
              : Gesture.Pan().enabled(false),
          )
        : [],
    [activeSelectedIndex, disabled, dragGesture, hand],
  );
  const deadCardCodes = useMemo(() => {
    const rulesBoard = snapshotBoardToRulesBoard(board);
    return new Set(
      findDeadCards(hand, rulesBoard).map((card) => cardCode(card)),
    );
  }, [board, hand]);

  const selectCard = (card: Card, index: number) => {
    const nextIndex = activeSelectedIndex === index ? null : index;
    const nextCard = nextIndex === null ? null : card;

    if (!controlled) {
      setInternalSelectedIndex(nextIndex);
    }
    onSelectionChange?.(nextCard, nextIndex);
  };

  return (
    <View
      accessibilityLabel="Your hand"
      pointerEvents="box-none"
      style={styles.dock}
      testID={testId('hand', 'dock')}
    >
      <View
        onLayout={(event) => setFanWidth(event.nativeEvent.layout.width)}
        style={[
          styles.fan,
          disabled && styles.waiting,
          fanWidth === 0 && styles.measuring,
        ]}
        testID={testId('hand', 'fan')}
      >
        {hand.map((card, index) => {
          const code = cardCode(card);
          const cardTestId = testId('hand', 'card', code);
          const selected = activeSelectedIndex === index;
          const dead = mode === 'drag' && deadCardCodes.has(code);
          const showTurnIn =
            mode === 'drag' && dead && onTurnInDeadCard !== undefined;

          const button = (
            <Pressable
              accessibilityLabel={`${describeCard(card)}${dead ? ' dead card' : ''}`}
              accessibilityRole="button"
              accessibilityState={{ disabled, selected }}
              disabled={disabled}
              key={`${code}-${index}`}
              onPress={disabled ? undefined : () => selectCard(card, index)}
              style={[
                styles.cardButton,
                {
                  backgroundColor: palette.light.boardPaper,
                  borderColor: selected ? colors.gold : 'rgba(48,34,25,0.19)',
                  marginLeft: index === 0 ? 0 : -overlap,
                  transform: transformFor(index, hand.length, selected),
                },
                selected ? styles.cardSelected : null,
              ]}
              testID={cardTestId}
            >
              <CardFace
                card={card}
                size={CARD_WIDTH}
                style={styles.cardFace}
                testID={`${cardTestId}.face`}
              />
              {dead ? (
                <Text
                  adjustsFontSizeToFit
                  numberOfLines={1}
                  style={styles.deadBadge}
                  testID={`${cardTestId}.dead`}
                >
                  DEAD
                </Text>
              ) : null}
              {showTurnIn ? (
                <Pressable
                  hitSlop={{ left: 3, right: 3 }}
                  accessibilityLabel={`Turn in ${describeCard(card)}`}
                  accessibilityRole="button"
                  accessibilityState={{ disabled }}
                  disabled={disabled}
                  onPress={(event) => {
                    if (disabled) return;
                    event.stopPropagation();
                    onTurnInDeadCard(card, index);
                  }}
                  style={[
                    styles.turnInButton,
                    { backgroundColor: colors.accent },
                  ]}
                  testID={`${cardTestId}.turnIn`}
                >
                  <Text
                    adjustsFontSizeToFit
                    numberOfLines={2}
                    style={[styles.turnInText, { color: colors.accentText }]}
                  >
                    Turn in
                  </Text>
                </Pressable>
              ) : null}
            </Pressable>
          );
          const gesture = gestures[index];
          return gesture ? (
            <GestureDetector key={`${code}-${index}`} gesture={gesture}>
              {button}
            </GestureDetector>
          ) : (
            button
          );
        })}
      </View>
    </View>
  );
}

function snapshotBoardToRulesBoard(
  board: Readonly<Record<Position, SnapshotBoardCell | undefined>>,
): Board {
  const entries: Array<[Position, SnapshotBoardCell]> = [];
  for (const [position, cell] of Object.entries(board)) {
    if (cell !== undefined) {
      entries.push([position as Position, cell]);
    }
  }
  return new Map(entries);
}

function cardCode(card: Card): string {
  return `${card.rank}${card.suit}`;
}

function transformFor(
  index: number,
  total: number,
  selected: boolean,
): [{ rotate: string }, { translateY: number }] {
  const center = (total - 1) / 2;
  const offset = index - center;
  return [
    { rotate: `${offset * 4}deg` },
    { translateY: selected ? -14 : Math.abs(offset) * 4 },
  ];
}

const styles = StyleSheet.create({
  dock: {
    alignItems: 'center',
    bottom: 0,
    left: 0,
    paddingBottom: 22,
    paddingHorizontal: 6,
    position: 'absolute',
    right: 0,
  },
  fan: {
    alignSelf: 'stretch',
    alignItems: 'flex-end',
    flexDirection: 'row',
    justifyContent: 'center',
    minHeight: 128,
  },
  // Fade the fan as one, so cards never show through each other.
  waiting: {
    opacity: 0.74,
  },
  measuring: {
    opacity: 0,
  },
  cardButton: {
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    elevation: 3,
    justifyContent: 'center',
    padding: 2,
    shadowColor: '#000000',
    shadowOffset: { height: 1, width: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
  },
  cardFace: {
    borderRadius: 7,
  },
  cardSelected: {
    borderWidth: 2,
  },
  // Leave the rank clear and keep both labels left of the next rotated card.
  deadBadge: {
    backgroundColor: '#dc2626',
    borderRadius: 4,
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '900',
    lineHeight: 12,
    left: 2,
    paddingVertical: 2,
    position: 'absolute',
    textAlign: 'center',
    top: 34,
    width: 36,
  },
  turnInButton: {
    alignItems: 'center',
    borderRadius: 8,
    bottom: 4,
    height: 44,
    justifyContent: 'center',
    left: 1,
    position: 'absolute',
    width: 38,
  },
  turnInText: {
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 14,
    textAlign: 'center',
  },
});
