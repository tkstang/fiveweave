import { describePosition } from '@sequence/client-state';
import type { GameViewState, PendingChoiceView } from '@sequence/client-state';
import { isCorner, type Position } from '@sequence/game-logic';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '../components/Button.tsx';
import { Text } from '../components/Text.tsx';
import { testId } from '../test/test-ids.ts';
import { nativeRadius, nativeTypography } from '../theme/native-tokens.ts';
import { useTheme } from '../theme/use-theme.ts';
import { GameIcon } from './GameIcon.tsx';
import { LineCards } from './LineCards.tsx';

export interface SequenceChoiceSubmit {
  cells: Position[];
  version: number;
}

export interface SequenceChoiceSheetProps {
  board: GameViewState['board'];
  chooserName?: string;
  disabled?: boolean;
  errorMessage?: string | null;
  isSubmitting?: boolean;
  mySeat: number;
  onChoose: (choice: SequenceChoiceSubmit) => void;
  onHighlightedCellsChange?: (cells: Position[]) => void;
  pendingChoice?: PendingChoiceView;
  version: number;
}

interface SequenceWindow {
  readonly cells: Position[];
  readonly id: string;
  readonly label: string;
}

export function sequenceChoiceWindows(
  pendingChoice: PendingChoiceView,
  board: GameViewState['board'],
): SequenceWindow[] {
  const placed = pendingChoice.placed;
  const windows: SequenceWindow[] = [];

  for (let start = 0; start <= pendingChoice.cells.length - 5; start += 1) {
    const cells = pendingChoice.cells.slice(start, start + 5);
    if (placed && !cells.includes(placed)) continue;
    // Every chip in this run is ours. Shared wild corners are never chips,
    // even if a SequenceCompleted event marked their position as locked.
    const locked = cells.filter(
      (cell) => !isCorner(cell) && board[cell]?.lockedBy !== undefined,
    );
    if (locked.length > 1) continue;

    windows.push({
      cells,
      id: `${start}:${cells.join('|')}`,
      label: cells.map(describePosition).join(', '),
    });
  }

  return windows;
}

export function SequenceChoiceSheet({
  board,
  chooserName,
  disabled = false,
  errorMessage = null,
  isSubmitting = false,
  mySeat,
  onChoose,
  onHighlightedCellsChange,
  pendingChoice,
  version,
}: SequenceChoiceSheetProps) {
  const { colors } = useTheme();
  const windows = useMemo(
    () => (pendingChoice ? sequenceChoiceWindows(pendingChoice, board) : []),
    [pendingChoice, board],
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const ownsChoice = pendingChoice?.seat === mySeat;
  // A fresh snapshot of the same run must preserve the player's pick.
  // A new run has different cell IDs, so it starts on the first legal line.
  const selectedWindow =
    windows.find((window) => window.id === selectedId) ?? windows[0] ?? null;
  const hasAdditionalRuns = (pendingChoice?.additionalRuns?.length ?? 0) > 0;

  useEffect(() => {
    onHighlightedCellsChange?.(
      ownsChoice && selectedWindow ? selectedWindow.cells : [],
    );
  }, [onHighlightedCellsChange, ownsChoice, selectedWindow]);

  if (!pendingChoice) {
    return null;
  }

  if (!ownsChoice) {
    return (
      <View
        accessibilityLiveRegion="polite"
        style={[
          styles.frozenBanner,
          { backgroundColor: colors.frozenBg, borderColor: colors.border },
        ]}
        testID={testId('sequenceChoice', 'frozen')}
      >
        <Text style={[styles.frozenText, { color: colors.text }]}>
          Waiting for {chooserName ?? `seat ${pendingChoice.seat + 1}`} to
          choose a line.
        </Text>
      </View>
    );
  }

  const choicesDisabled = disabled || isSubmitting;
  const submitDisabled = choicesDisabled || selectedWindow === null;

  return (
    <View
      accessibilityLabel="Choose a line of five"
      style={[
        styles.sheet,
        { backgroundColor: colors.surfaceRaised, borderColor: colors.border },
      ]}
      testID={testId('sequenceChoice', 'sheet')}
    >
      <View style={styles.header}>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: colors.text }]}
        >
          Choose a line of five
        </Text>
        {pendingChoice.placed ? (
          <Text style={[styles.body, { color: colors.textMuted }]}>
            {`Your chip is on the ${describePosition(pendingChoice.placed)}.`}
          </Text>
        ) : null}
      </View>

      <View style={styles.windowList}>
        {windows.map((window, index) => {
          const selected = selectedWindow?.id === window.id;

          return (
            <Pressable
              accessibilityLabel={`Line ${index + 1}, ${window.label}`}
              accessibilityRole="button"
              accessibilityState={{ selected, disabled: choicesDisabled }}
              disabled={choicesDisabled}
              key={window.id}
              onPress={() => setSelectedId(window.id)}
              style={[
                styles.windowButton,
                {
                  backgroundColor: selected
                    ? colors.feltDark
                    : colors.surfaceSunken,
                  borderColor: selected ? colors.gold : colors.border,
                },
              ]}
              testID={testId('sequenceChoice', 'window', index)}
            >
              <LineCards cells={window.cells} />
              <View style={styles.check}>
                {selected ? (
                  <GameIcon name="check" color={colors.gold} />
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>

      {windows.length === 0 ? (
        <Text
          accessibilityRole="alert"
          style={[styles.errorText, { color: colors.danger }]}
        >
          No valid line of five includes the chip you placed.
        </Text>
      ) : null}

      {hasAdditionalRuns ? (
        <Text style={[styles.body, { color: colors.textMuted }]}>
          Another line may follow.
        </Text>
      ) : null}

      {errorMessage ? (
        <Text
          accessibilityRole="alert"
          style={[styles.errorText, { color: colors.danger }]}
          testID={testId('sequenceChoice', 'error')}
        >
          {errorMessage}
        </Text>
      ) : null}

      <Button
        block
        disabled={submitDisabled}
        onPress={() => {
          if (!selectedWindow) return;
          onChoose({ cells: selectedWindow.cells, version });
        }}
        testID={testId('sequenceChoice', 'submit')}
      >
        {isSubmitting ? 'Locking…' : 'Lock line'}
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  body: {
    fontSize: 13,
    lineHeight: 18,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  frozenBanner: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  frozenText: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 18,
  },
  header: {
    display: 'flex',
    flexDirection: 'column',
    gap: 3,
  },
  sheet: {
    alignSelf: 'stretch',
    borderRadius: nativeRadius.lg,
    borderWidth: 1,
    gap: 8,
    padding: 10,
  },
  title: nativeTypography.title,
  windowButton: {
    alignItems: 'center',
    borderRadius: nativeRadius.md,
    borderWidth: 2,
    flexDirection: 'row',
    gap: 4,
    justifyContent: 'space-between',
    minHeight: 44,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  check: { flexShrink: 0, width: 20, height: 20 },
  windowList: { gap: 6 },
});
