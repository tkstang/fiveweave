'use client';

import {
  boardFace,
  describePosition,
  type PendingChoiceView,
} from '@sequence/client-state';
import { parseBoardCell, type Position } from '@sequence/game-logic';
import * as stylex from '@stylexjs/stylex';

import { Card } from '@/components/card.tsx';
import {
  color,
  fontSize,
  fontWeight,
  radius,
  space,
} from '@/styles/tokens.stylex.ts';

const REQUIRED_CELLS = 5;

const styles = stylex.create({
  card: {
    marginInline: 'auto',
    display: 'flex',
    width: '100%',
    maxWidth: 'min(94vw, 680px)',
    flexDirection: 'column',
    gap: space.sm,
    padding: space.md,
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: color.highlight,
    borderRadius: radius.xl,
    backgroundColor: color.savedBg,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  title: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.black,
    color: color.text,
  },
  count: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    color: color.textMuted,
  },
  confirm: {
    minHeight: '44px',
    borderWidth: 0,
    borderRadius: radius.md,
    paddingInline: space.lg,
    paddingBlock: space.sm,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    cursor: { default: 'pointer', ':disabled': 'not-allowed' },
    backgroundColor: {
      default: color.accent,
      ':disabled': color.slateSoft,
    },
    color: { default: color.accentText, ':disabled': color.textOnDark },
    transitionProperty: 'background-color, color',
    transitionDuration: '140ms',
    transitionTimingFunction: 'ease',
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineWidth: { default: '0', ':focus-visible': '2px' },
    outlineColor: color.focusRing,
    outlineOffset: '2px',
  },
  cellGrid: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '6px',
  },
  chipBtn: {
    minWidth: '44px',
    minHeight: '44px',
    borderRadius: radius.md,
    borderWidth: '1px',
    borderStyle: 'solid',
    paddingInline: space.xs,
    fontSize: fontSize.md,
    fontWeight: fontWeight.bold,
    cursor: { default: 'pointer', ':disabled': 'not-allowed' },
    transitionProperty: 'background-color, border-color, color',
    transitionDuration: '140ms',
    transitionTimingFunction: 'ease',
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineWidth: { default: '0', ':focus-visible': '2px' },
    outlineColor: color.focusRing,
    outlineOffset: '2px',
  },
  chipSelected: {
    borderColor: color.accent,
    backgroundColor: color.accent,
    color: color.accentText,
  },
  chipUnselected: {
    borderColor: color.border,
    backgroundColor: color.boardPaper,
    color: color.boardInk,
  },
  red: {
    color: color.boardRed,
  },
  index: {
    fontSize: fontSize.xs,
    marginInlineStart: space.xs,
  },
  chipPinned: {
    boxShadow: `0 0 0 1px ${color.savedBg}, 0 0 0 3px ${color.text}`,
  },
});

export function initialChoiceSelection(
  pendingChoice?: PendingChoiceView,
): Position[] {
  return pendingChoice?.placed ? [pendingChoice.placed] : [];
}

export function toggleChoiceCell(
  selectedCells: readonly Position[],
  cell: Position,
  pendingChoice: PendingChoiceView,
): Position[] {
  if (!pendingChoice.cells.includes(cell)) return [...selectedCells];
  if (pendingChoice.placed === cell) {
    return selectedCells.includes(cell)
      ? [...selectedCells]
      : [cell, ...selectedCells].slice(0, REQUIRED_CELLS);
  }
  if (selectedCells.includes(cell)) {
    return selectedCells.filter((selected) => selected !== cell);
  }
  if (selectedCells.length >= REQUIRED_CELLS) return [...selectedCells];
  return [...selectedCells, cell];
}

export interface SequenceChoiceProps {
  pendingChoice: PendingChoiceView;
  selectedCells: readonly Position[];
  isActor: boolean;
  actorName: string;
  isSubmitting?: boolean;
  onToggleCell: (cell: Position) => void;
  onConfirm: (cells: Position[]) => void;
}

export function SequenceChoice({
  pendingChoice,
  selectedCells,
  isActor,
  actorName,
  isSubmitting = false,
  onToggleCell,
  onConfirm,
}: SequenceChoiceProps) {
  const selected = new Set(selectedCells);
  const labels = pendingChoice.cells.map(describePosition);
  const ready = selectedCells.length === REQUIRED_CELLS;
  const hasAdditionalRuns = (pendingChoice.additionalRuns?.length ?? 0) > 0;
  const cardProps = stylex.props(styles.card);

  return (
    <Card className={cardProps.className} style={cardProps.style}>
      <div {...stylex.props(styles.header)}>
        <div>
          <p {...stylex.props(styles.title)}>
            {isActor ? 'Choose a line of five' : `${actorName} choosing`}
          </p>
          <p {...stylex.props(styles.count)}>
            {selectedCells.length}/{REQUIRED_CELLS}
            {hasAdditionalRuns
              ? ' · Another choice may follow once this line is locked.'
              : ''}
          </p>
        </div>
        {isActor ? (
          <button
            type="button"
            disabled={!ready || isSubmitting}
            onClick={() => onConfirm([...selectedCells])}
            {...stylex.props(styles.confirm)}
          >
            Confirm
          </button>
        ) : null}
      </div>
      <div {...stylex.props(styles.cellGrid)}>
        {pendingChoice.cells.map((cell, index) => {
          const card = parseBoardCell(cell);
          const face = card.kind === 'card' ? boardFace(card) : null;
          const name = labels[index]!;
          const duplicate = labels.indexOf(name) !== labels.lastIndexOf(name);
          const isSelected = selected.has(cell);
          const isPinned = pendingChoice.placed === cell;
          return (
            <button
              key={cell}
              type="button"
              disabled={!isActor}
              aria-label={`${name}, space ${index + 1} of ${labels.length}${isPinned ? ', placed chip' : ''}`}
              aria-pressed={isSelected}
              onClick={() => onToggleCell(cell)}
              {...stylex.props(
                styles.chipBtn,
                isSelected ? styles.chipSelected : styles.chipUnselected,
                !isSelected && face?.red && styles.red,
                isPinned && styles.chipPinned,
              )}
            >
              {face ? `${face.rank}${face.suit}` : '★'}
              {duplicate ? (
                <span {...stylex.props(styles.index)}>#{index + 1}</span>
              ) : null}
            </button>
          );
        })}
      </div>
    </Card>
  );
}
