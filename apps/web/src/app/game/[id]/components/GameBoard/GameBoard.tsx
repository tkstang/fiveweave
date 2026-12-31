'use client';

import type { SnapshotBoardCell } from '@sequence/client-state';
import type { Position } from '@sequence/game-logic';
import * as stylex from '@stylexjs/stylex';
import { useEffect, useMemo } from 'react';
import type { CSSProperties } from 'react';

import { radius } from '@/styles/tokens.stylex.ts';

import { BoardCell } from './components/BoardCell.tsx';
import { allCardAssetPaths, buildBoardCells } from './GameBoard.utils.ts';

// The height comes from the viewport and the width follows from the card shape,
// so a selection, a pending move or a new message never resizes the board. The
// screen around it says how much height it needs through `--board-reserve`. The
// 17rem floor keeps every cell at least 24px wide; below that the page scrolls.
const HEIGHT = 'calc(100dvh - var(--board-reserve, 22rem))';
const PORTRAIT_WIDTH = `min(100%, var(--board-max-width, 560px), max(17rem, calc(${HEIGHT} * 0.717)))`;
const LANDSCAPE_WIDTH = `min(100%, var(--board-max-width, 880px), max(17rem, calc(${HEIGHT} * 1.395)))`;
const PORTRAIT_RATIO = '224.225 / 312.808';
const LANDSCAPE_RATIO = '312.808 / 224.225';

const styles = stylex.create({
  frame: {
    position: 'relative',
    marginInline: 'auto',
  },
  board: {
    display: 'grid',
    gridTemplateColumns: 'repeat(10, minmax(0, 1fr))',
    gridTemplateRows: 'repeat(10, minmax(0, 1fr))',
    gap: '2px',
    padding: '5px',
    borderRadius: radius.md,
    backgroundColor: '#092d26',
    boxShadow:
      '0 0 0 1px #e0bd70, 0 0 0 4px #0e332b, 0 6px 18px rgba(4,19,24,0.4)',
  },
});

export interface GameBoardProps {
  board: Record<Position, SnapshotBoardCell>;
  /** Large ranks and suits instead of full cards. */
  largeFaces?: boolean;
  /** Whole-board turn in degrees: 0, 90, 180 or 270. */
  rotation?: number;
  validTargets?: readonly Position[];
  hoverPosition?: Position | null;
  pendingChoiceCells?: readonly Position[];
  choiceSelectedCells?: readonly Position[];
  winningCells?: readonly Position[];
  canDragCell?: (position: Position) => boolean;
  onCellSelect?: (position: Position) => void;
  onCellHover?: (position: Position | null) => void;
  onCellDragStart?: (position: Position) => void;
  onCellDragEnd?: () => void;
  onCellDragOver?: (position: Position | null) => void;
  onCellDrop?: (position: Position) => void;
}

export function usePreloadCardAssets(enabled = true) {
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;
    for (const src of allCardAssetPaths()) {
      const image = new Image();
      image.src = src;
    }
  }, [enabled]);
}

export function GameBoard({
  board,
  largeFaces = false,
  rotation = 0,
  validTargets = [],
  hoverPosition = null,
  pendingChoiceCells = [],
  choiceSelectedCells = [],
  winningCells = [],
  canDragCell,
  onCellSelect,
  onCellHover,
  onCellDragStart,
  onCellDragEnd,
  onCellDragOver,
  onCellDrop,
}: GameBoardProps) {
  usePreloadCardAssets();
  const cells = useMemo(
    () =>
      buildBoardCells({
        board,
        validTargets,
        hoverPosition,
        pendingChoiceCells,
        choiceSelectedCells,
        winningCells,
      }),
    [
      board,
      choiceSelectedCells,
      hoverPosition,
      pendingChoiceCells,
      validTargets,
      winningCells,
    ],
  );

  const quarter = rotation % 180 !== 0;
  // Spotlight: only while a selected card's targets are being previewed
  // (validTargets is empty otherwise — it never auto-lists all plays).
  const spotlight = validTargets.length > 0;
  const frameProps = stylex.props(styles.frame);
  const boardProps = stylex.props(styles.board);

  const frameStyle: CSSProperties = {
    ...frameProps.style,
    width: quarter ? LANDSCAPE_WIDTH : PORTRAIT_WIDTH,
    aspectRatio: quarter ? LANDSCAPE_RATIO : PORTRAIT_RATIO,
  };

  // Everything inside the board turns together, so cards, chips and tap targets
  // stay matched. On a quarter turn the upright grid takes the frame's sides
  // swapped (71.7% of its width, 139.5% of its height) and turns to fill it.
  const boardStyle: CSSProperties = {
    ...boardProps.style,
    position: 'absolute',
    insetBlockStart: '50%',
    insetInlineStart: '50%',
    width: quarter ? '71.682%' : '100%',
    height: quarter ? '139.505%' : '100%',
    transform: `translate(-50%, -50%) rotate(${rotation}deg)`,
  };

  return (
    <div className={frameProps.className} style={frameStyle}>
      <div
        role="grid"
        aria-label="Fiveweave board"
        className={boardProps.className}
        style={boardStyle}
      >
        {cells.map((cell) => (
          <BoardCell
            key={cell.position}
            position={cell.position}
            isCorner={cell.isCorner}
            cardCode={cell.cardCode}
            face={largeFaces ? cell.face : null}
            faceRotation={rotation}
            assetPath={cell.assetPath}
            chip={cell.chip}
            lockedBy={cell.lockedBy}
            highlight={cell.highlight}
            winning={cell.winning}
            dimmed={
              spotlight &&
              !largeFaces &&
              !cell.chip &&
              cell.highlight !== 'valid-target' &&
              cell.highlight !== 'hover-confirm'
            }
            draggable={canDragCell?.(cell.position) ?? false}
            onSelect={onCellSelect}
            onHover={onCellHover}
            onDragStart={onCellDragStart}
            onDragEnd={onCellDragEnd}
            onDragOver={onCellDragOver}
            onDrop={onCellDrop}
          />
        ))}
      </div>
    </div>
  );
}
