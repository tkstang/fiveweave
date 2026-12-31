'use client';

import { describeCard } from '@sequence/client-state';
import type { Card } from '@sequence/game-logic';
import * as stylex from '@stylexjs/stylex';
import Image from 'next/image';
import type { DragEvent } from 'react';

import { color, fontWeight, radius, space } from '@/styles/tokens.stylex.ts';

import { cardAssetPath } from '../GameBoard/GameBoard.utils.ts';

export interface CardHandProps {
  hand: readonly Card[];
  mode: 'tap' | 'drag';
  selectedIndex?: number | null;
  deadCardIndexes?: readonly number[];
  onSelectCard?: (card: Card, index: number) => void;
  onCardDragStart?: (card: Card, index: number) => void;
  onCardDragEnd?: () => void;
}

function cardCode(card: Card): string {
  return `${card.rank}${card.suit}`;
}

function transformFor(index: number, total: number, selected: boolean): string {
  const offset = index - (total - 1) / 2;
  const y = offset * offset * 1.1 - (selected ? 12 : 0);
  return `translateY(${y}px) rotate(${offset * 3.5}deg)`;
}

const styles = stylex.create({
  // The whole fan always shows. The game screen sets `--hand-card` to a smaller
  // width on short screens so the hand stays in view under the board.
  section: {
    marginInline: 'auto',
    width: '100%',
    maxWidth: '32rem',
    paddingBlockStart: '16px',
    paddingBlockEnd: '18px',
  },
  // Each slot is narrower than its card, so cards overlap and always fit. The
  // end padding makes up for the last card hanging out of its slot.
  fan: {
    display: 'flex',
    justifyContent: 'center',
    paddingInlineEnd: 'calc(var(--hand-card, 78px) * 0.37)',
  },
  slot: {
    display: 'flex',
    minWidth: 0,
    flex: '0 1 var(--hand-slot, calc(var(--hand-card, 78px) * 0.7))',
  },
  card: {
    position: 'relative',
    width: 'var(--hand-card, 78px)',
    aspectRatio: '224.225 / 312.808',
    flexShrink: 0,
    borderRadius: '5px',
    borderWidth: 0,
    borderStyle: 'solid',
    padding: 0,
    backgroundColor: color.boardPaper,
    boxShadow: '0 1px 6px rgba(0,0,0,0.3)',
    cursor: 'pointer',
    transitionProperty: 'transform, box-shadow',
    transitionDuration: '140ms',
    transitionTimingFunction: 'ease',
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineWidth: { default: '0', ':focus-visible': '3px' },
    outlineColor: color.textOnDark,
    outlineOffset: '4px',
  },
  cardSelected: {
    boxShadow: `0 0 0 3px ${color.gold}, 0 4px 12px rgba(0,0,0,0.35)`,
  },
  cardImage: {
    borderRadius: '5px',
    objectFit: 'contain',
  },
  deadBadge: {
    position: 'absolute',
    insetBlockEnd: space.xs,
    // Near the leading edge, which the next card never covers.
    insetInlineStart: space.xs,
    borderRadius: radius.sm,
    paddingInline: space.xs,
    backgroundColor: color.danger,
    fontSize: '0.6rem',
    fontWeight: fontWeight.black,
    textTransform: 'uppercase',
    color: color.dangerText,
  },
});

/** The hand as a fan. Tap a card to select it; in drag mode, drag it out. */
export function CardHand({
  hand,
  mode,
  selectedIndex = null,
  deadCardIndexes = [],
  onSelectCard,
  onCardDragStart,
  onCardDragEnd,
}: CardHandProps) {
  const dead = new Set(deadCardIndexes);

  return (
    <section aria-label="Your hand" {...stylex.props(styles.section)}>
      <div {...stylex.props(styles.fan)}>
        {hand.map((card, index) => {
          const code = cardCode(card);
          const selected = selectedIndex === index;
          const isDead = mode === 'tap' && dead.has(index);
          const draggable = mode === 'drag' && onCardDragStart !== undefined;
          const handleDragStart = (event: DragEvent<HTMLButtonElement>) => {
            if (!draggable) return;
            event.dataTransfer.effectAllowed = 'move';
            event.dataTransfer.setData('text/plain', code);
            onCardDragStart?.(card, index);
          };
          const cardProps = stylex.props(
            styles.card,
            selected && styles.cardSelected,
          );
          return (
            <span key={`${code}-${index}`} {...stylex.props(styles.slot)}>
              <button
                type="button"
                aria-label={`${describeCard(card)}${isDead ? ' dead card' : ''}`}
                aria-pressed={selected}
                draggable={draggable}
                onClick={() => onSelectCard?.(card, index)}
                onDragStart={handleDragStart}
                onDragEnd={onCardDragEnd}
                className={cardProps.className}
                style={{
                  ...cardProps.style,
                  transform: transformFor(index, hand.length, selected),
                }}
              >
                <Image
                  src={cardAssetPath(code)}
                  alt=""
                  fill
                  sizes="80px"
                  unoptimized
                  {...stylex.props(styles.cardImage)}
                />
                {isDead ? (
                  <span {...stylex.props(styles.deadBadge)}>dead</span>
                ) : null}
              </button>
            </span>
          );
        })}
      </div>
    </section>
  );
}
