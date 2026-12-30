import type { Position } from '@sequence/game-logic';
import * as stylex from '@stylexjs/stylex';
import Image from 'next/image';
import type { DragEvent } from 'react';

import { color, fontWeight, shadow } from '@/styles/tokens.stylex.ts';

import type { BoardCellView, CellHighlight } from '../GameBoard.utils.ts';
import { Chip } from './Chip.tsx';

export interface BoardCellProps {
  position: Position;
  isCorner: boolean;
  cardCode: string | null;
  face?: BoardCellView['face'];
  faceRotation?: number;
  assetPath: string | null;
  chip?: 1 | 2 | 3;
  lockedBy?: number;
  highlight?: CellHighlight;
  winning?: boolean;
  /** Dimmed by the target-preview spotlight (every non-target cell). */
  dimmed?: boolean;
  draggable?: boolean;
  onSelect?: (position: Position) => void;
  onHover?: (position: Position | null) => void;
  onDragStart?: (position: Position) => void;
  onDragEnd?: () => void;
  onDragOver?: (position: Position | null) => void;
  onDrop?: (position: Position) => void;
}

const styles = stylex.create({
  cell: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: '3px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: color.border,
    backgroundColor: color.surface,
    boxShadow: {
      default: shadow.sm,
      ':focus-visible': `0 0 0 5px ${color.boardInk}`,
    },
    padding: 0,
    cursor: 'pointer',
    transitionProperty: 'box-shadow, filter, outline-color',
    transitionDuration: '140ms',
    transitionTimingFunction: 'ease',
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineWidth: { default: '0', ':focus-visible': '2px' },
    outlineColor: color.boardGold,
    zIndex: { default: 'auto', ':focus-visible': 2 },
    outlineOffset: '1px',
  },
  corner: {
    backgroundColor: color.boardGold,
  },
  symbolic: {
    containerType: 'size',
    backgroundColor: color.boardPaper,
  },
  face: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'column',
    fontSize: 'min(64cqw, 46cqh)',
    fontWeight: fontWeight.bold,
    lineHeight: 1,
    color: color.boardInk,
    pointerEvents: 'none',
  },
  red: {
    color: color.boardRed,
  },
  highlightValid: {
    // Spotlight: valid cells stay bright and lift above the dimmed board. The
    // dimming of the other cells (see `dimmed` + GameBoard) is the primary cue.
    zIndex: { default: 1, ':focus-visible': 2 },
    boxShadow: {
      default: shadow.lg,
      ':focus-visible': `0 0 0 5px ${color.boardInk}`,
    },
  },
  dimmed: {
    // Applied to every non-target cell while a card's targets are previewed.
    filter: {
      default: 'brightness(0.32) saturate(0.75)',
      ':focus-visible': 'none',
    },
  },
  index: {
    insetBlockEnd: 'auto',
    height: '32cqw',
    fontSize: '29cqw',
  },
  marks: { whiteSpace: 'pre', flexShrink: 0 },
  ring: {
    position: 'absolute',
    inset: 0,
    pointerEvents: 'none',
    borderRadius: 'inherit',
    boxShadow: `inset 0 0 0 2px ${color.boardInk}, inset 0 0 0 3px ${color.boardPaper}`,
  },
  // Leave the rank and suit above an occupied chip clear of the ring.
  belowIndex: { insetBlockStart: '32cqw' },
  selectedRing: {
    boxShadow: `inset 0 0 0 1px ${color.boardInk}, inset 0 0 0 4px ${color.boardGold}, inset 0 0 0 5px ${color.boardInk}`,
  },
  winning: {
    outlineStyle: 'solid',
    outlineWidth: '2px',
    outlineColor: color.boardGold,
    outlineOffset: '1px',
  },
  image: {
    objectFit: 'contain',
  },
  wild: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 'clamp(0.45rem, 1.6vw, 0.8rem)',
    fontWeight: fontWeight.black,
    color: color.boardInk,
  },
});

export function BoardCell({
  position,
  isCorner,
  cardCode,
  face,
  faceRotation = 0,
  assetPath,
  chip,
  lockedBy,
  highlight,
  winning = false,
  dimmed = false,
  draggable = false,
  onSelect,
  onHover,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDrop,
}: BoardCellProps) {
  const quarterTurn = faceRotation % 180 !== 0;
  // The small index above a chip has the opposite aspect ratio to a free cell.
  const stacked = chip ? quarterTurn : !quarterTurn;
  const selected =
    highlight === 'choice-selected' || highlight === 'hover-confirm';
  const label = isCorner ? 'wild corner' : (cardCode ?? position);
  const handleDragStart = (event: DragEvent<HTMLButtonElement>) => {
    if (!draggable) {
      event.preventDefault();
      return;
    }
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', position);
    onDragStart?.(position);
  };
  const handleDragOver = (event: DragEvent<HTMLButtonElement>) => {
    if (!onDrop) return;
    event.preventDefault();
    onDragOver?.(position);
  };
  const handleDrop = (event: DragEvent<HTMLButtonElement>) => {
    if (!onDrop) return;
    event.preventDefault();
    onDragOver?.(null);
    onDrop(position);
  };

  const imageProps = stylex.props(styles.image);

  return (
    <button
      type="button"
      aria-label={`${label} ${position}`}
      data-position={position}
      data-highlight={highlight}
      draggable={draggable}
      onClick={() => onSelect?.(position)}
      onPointerEnter={() => onHover?.(position)}
      onPointerLeave={() => onHover?.(null)}
      onDragStart={handleDragStart}
      onDragEnd={() => {
        onDragOver?.(null);
        onDragEnd?.();
      }}
      onDragOver={handleDragOver}
      onDragLeave={() => onDragOver?.(null)}
      onDrop={handleDrop}
      {...stylex.props(
        styles.cell,
        isCorner && styles.corner,
        face && styles.symbolic,
        dimmed && styles.dimmed,
        highlight === 'valid-target' && styles.highlightValid,
        winning && styles.winning,
      )}
    >
      {face ? (
        <span
          aria-hidden
          {...stylex.props(
            styles.face,
            chip && styles.index,
            face.red && styles.red,
          )}
        >
          <span
            {...stylex.props(styles.marks)}
            style={{ transform: `rotate(${-faceRotation}deg)` }}
          >
            {`${face.rank}${stacked ? '\n' : ''}${face.suit}`}
          </span>
        </span>
      ) : assetPath ? (
        <Image
          src={assetPath}
          alt=""
          fill
          sizes="7vw"
          unoptimized
          className={imageProps.className}
          style={imageProps.style}
        />
      ) : (
        <span aria-hidden {...stylex.props(styles.wild)}>
          W
        </span>
      )}
      {selected || highlight === 'pending-choice' ? (
        <span
          aria-hidden
          {...stylex.props(
            styles.ring,
            selected && styles.selectedRing,
            face && chip && styles.belowIndex,
          )}
        />
      ) : null}
      {chip ? (
        <Chip team={chip} locked={lockedBy !== undefined} winning={winning} />
      ) : null}
    </button>
  );
}
