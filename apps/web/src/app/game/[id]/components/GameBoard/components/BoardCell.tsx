import type { Position } from '@sequence/game-logic';
import * as stylex from '@stylexjs/stylex';
import Image from 'next/image';
import type { DragEvent } from 'react';
import { useId } from 'react';

import { color, fontWeight } from '@/styles/tokens.stylex.ts';

import { GameIcon } from '../../GameIcon.tsx';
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
  /** Quieted a little while a card's playable spaces are shown. */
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
    borderWidth: 0,
    borderStyle: 'solid',
    backgroundColor: color.boardPaper,
    boxShadow: {
      default: 'none',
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
  // Corners are cream, so gold always means a space you can play.
  corner: {
    containerType: 'size',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#efe8d5',
    color: '#204a3f',
  },
  symbolic: {
    containerType: 'size',
    backgroundColor: '#efe8d5',
  },
  taken: { backgroundColor: '#bdc7b3' },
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
  // A playable space: solid gold with a dark edge, so it reads by brightness
  // and outline as well as color.
  highlightValid: {
    zIndex: { default: 1, ':focus-visible': 2 },
    backgroundColor: '#ffdb6c',
    boxShadow: {
      default:
        'inset 0 0 0 1px #77530a, 0 0 0 1.5px #ffdc64, 0 0 0 3px #372408, 0 0 11px 3px #ffcc25',
      ':focus-visible': `0 0 0 5px ${color.boardInk}`,
    },
  },
  redOnGold: { color: '#781d19' },
  // Full cards are bright and detailed, so quiet them slightly. Every rank and
  // chip must stay readable.
  dimmed: {
    filter: {
      default: 'brightness(0.82) sepia(0.14)',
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
  // Let the gold show through the paper of a full card.
  imageOnGold: { mixBlendMode: 'multiply' },
  imageTaken: { opacity: 0.45 },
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
  const chipDescriptionId = useId();
  const quarterTurn = faceRotation % 180 !== 0;
  // The small index above a chip has the opposite aspect ratio to a free cell.
  const stacked = chip ? quarterTurn : !quarterTurn;
  const selected =
    highlight === 'choice-selected' || highlight === 'hover-confirm';
  const playable = highlight === 'valid-target';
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

  const imageProps = stylex.props(
    styles.image,
    playable && styles.imageOnGold,
    chip && styles.imageTaken,
  );

  return (
    <button
      type="button"
      aria-label={`${label} ${position}`}
      aria-describedby={chip ? chipDescriptionId : undefined}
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
        chip && styles.taken,
        dimmed && styles.dimmed,
        playable && styles.highlightValid,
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
            face.red && playable && styles.redOnGold,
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
        <GameIcon name="star" size="min(52cqw, 20px)" />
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
        <Chip
          descriptionId={chipDescriptionId}
          team={chip}
          locked={lockedBy !== undefined}
          winning={winning}
          faceRotation={face ? faceRotation : undefined}
        />
      ) : null}
    </button>
  );
}
