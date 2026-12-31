'use client';

import type { Card } from '@sequence/game-logic';
import * as stylex from '@stylexjs/stylex';

import { Button } from '@/components/button.tsx';
import {
  color,
  fontFamily,
  fontSize,
  fontWeight,
  radius,
  space,
} from '@/styles/tokens.stylex.ts';

export interface VisibleHandInput {
  local: boolean;
  localHands?: readonly (readonly Card[])[];
  fallbackHand: readonly Card[];
  seat: number;
  veiled: boolean;
}

export function visibleHandForSeat({
  local,
  localHands,
  fallbackHand,
  seat,
  veiled,
}: VisibleHandInput): readonly Card[] {
  if (veiled) return [];
  if (!local) return fallbackHand;
  return localHands?.[seat] ?? [];
}

export interface HandoffScreenProps {
  playerName: string;
  lastMoveLabel?: string;
  onReveal: () => void;
}

const SHORT = '@media (orientation: landscape) and (max-height: 500px)';

const styles = stylex.create({
  // As tall as the hand it covers, so the board stays put between turns.
  surface: {
    display: 'flex',
    minHeight: 'calc(var(--hand-card, 78px) * 1.395 + 26px)',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: { default: space.sm, [SHORT]: space.xs },
    marginInline: 'auto',
    marginBlockEnd: '8px',
    width: '100%',
    maxWidth: '32rem',
    padding: { default: space.md, [SHORT]: space.xs },
    borderRadius: radius.lg,
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: color.gold,
    backgroundColor: '#093127',
    color: color.textOnDark,
    textAlign: 'center',
    overflowWrap: 'anywhere',
  },
  lastMove: {
    margin: 0,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: color.feltMuted,
  },
  prompt: {
    margin: 0,
    fontFamily: fontFamily.display,
    fontSize: fontSize.lg,
  },
});

export function HandoffScreen({
  playerName,
  lastMoveLabel,
  onReveal,
}: HandoffScreenProps) {
  return (
    <div {...stylex.props(styles.surface)}>
      {lastMoveLabel ? (
        <p {...stylex.props(styles.lastMove)}>{lastMoveLabel}</p>
      ) : null}
      <p {...stylex.props(styles.prompt)}>Pass to {playerName}</p>
      <Button variant="gold" size="lg" onClick={onReveal}>
        Show hand
      </Button>
    </div>
  );
}
