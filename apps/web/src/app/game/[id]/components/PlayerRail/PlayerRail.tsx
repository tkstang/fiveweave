'use client';

import {
  describeCard,
  type SnapshotPlayer,
  type SnapshotSequence,
} from '@sequence/client-state';
import type { Card, Team } from '@sequence/game-logic';
import * as stylex from '@stylexjs/stylex';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { useEffect, useMemo, useState } from 'react';

import { TeamChip } from '@/components/team-chip.tsx';
import {
  color,
  fontFamily,
  fontSize,
  fontWeight,
  radius,
  space,
} from '@/styles/tokens.stylex.ts';

import { cardAssetPath } from '../GameBoard/GameBoard.utils.ts';
import { GameIcon } from '../GameIcon.tsx';
import { TEAM_META } from '../LobbyTeams/LobbyTeams.tsx';

export interface PlayerRailProps {
  players: readonly SnapshotPlayer[];
  currentSeat: number;
  /** The viewer's own seat. Leave unset when players share one device. */
  mySeat?: number;
  round: number;
  sequences: readonly SnapshotSequence[];
  lastPlayedCards?: Record<number, Card>;
  timerSeconds: number | null;
  turnDeadlineAt?: string | null;
  turnRemainingMs?: number | null;
  status: string;
  /** The current player's move is on its way to the server. */
  movePending?: boolean;
  nowMs?: number;
  /** The settings button at the end of the bar. */
  settings?: ReactNode;
  confirmation?: ReactNode;
}

function cardCode(card: Card): string {
  return `${card.rank}${card.suit}`;
}

export function formatRemaining(ms: number): string {
  const safe = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function sequenceCounts(sequences: readonly SnapshotSequence[]) {
  const counts: Record<Team, number> = { 1: 0, 2: 0, 3: 0 };
  for (const sequence of sequences) {
    counts[sequence.team] += 1;
  }
  return counts;
}

const SHORT = '@media (orientation: landscape) and (max-height: 500px)';
const TIGHT = '@media (orientation: landscape) and (max-height: 389px)';

const styles = stylex.create({
  // The bar and the players are separate areas of the game screen's grid, so
  // the header itself takes no box.
  header: { display: 'contents' },
  bar: {
    gridArea: 'bar',
    display: 'flex',
    minWidth: 0,
    minHeight: '44px',
    alignItems: 'center',
    gap: space.sm,
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: color.feltLine,
  },
  brand: {
    width: '7.25rem',
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: '6px',
    fontFamily: fontFamily.display,
    fontSize: '1.25rem',
    lineHeight: 1,
    letterSpacing: '-0.04em',
    color: color.textOnDark,
  },
  brandMark: { color: color.gold },
  meta: {
    display: 'flex',
    minWidth: 0,
    flex: '1 1 0%',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: space.sm,
    rowGap: '2px',
    fontSize: '0.7rem',
    fontWeight: fontWeight.bold,
    lineHeight: 1.2,
    letterSpacing: '0.07em',
    textTransform: 'uppercase',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
    color: color.gold,
  },
  timer: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    paddingInline: '7px',
    paddingBlock: '2px',
    borderRadius: radius.pill,
    backgroundColor: color.gold,
    color: color.feltDark,
  },
  timerPaused: {
    backgroundColor: 'transparent',
    color: color.gold,
    boxShadow: `inset 0 0 0 1px ${color.gold}`,
  },
  players: {
    '--chip-size': { default: '28px', [SHORT]: '20px' },
    gridArea: 'players',
    display: 'grid',
    alignContent: 'center',
    gridTemplateColumns: 'var(--player-columns, repeat(2, minmax(0, 1fr)))',
    gap: { default: space.sm, [SHORT]: 'var(--short-gap, 4px)' },
    minWidth: 0,
  },
  // A fixed height, so turns and last cards never move the board.
  player: {
    display: 'flex',
    height: 'var(--player-height, 52px)',
    minWidth: 0,
    alignItems: 'center',
    gap: { default: space.sm, [SHORT]: space.xs },
    borderRadius: radius.md,
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: color.feltLine,
    paddingInline: { default: space.sm, [SHORT]: space.xs },
    color: color.textOnDark,
    transitionProperty: 'border-color, background-color',
    transitionDuration: '140ms',
    transitionTimingFunction: 'ease',
  },
  playerActive: {
    borderColor: color.gold,
    backgroundColor: 'rgba(9,49,39,0.53)',
    boxShadow: `inset 0 0 0 1px ${color.gold}`,
  },
  srOnly: {
    position: 'absolute',
    width: '1px',
    height: '1px',
    overflow: 'hidden',
    clipPath: 'inset(50%)',
  },
  identity: {
    display: 'flex',
    minWidth: 0,
    flex: '1 1 0%',
    flexDirection: 'column',
    lineHeight: 1.25,
  },
  name: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontSize: { default: '0.95rem', [SHORT]: '0.875rem' },
    fontWeight: fontWeight.bold,
  },
  detail: {
    whiteSpace: 'nowrap',
    fontSize: { default: fontSize.xs, [SHORT]: '0.6875rem' },
    fontWeight: fontWeight.semibold,
    color: color.feltMuted,
  },
  detailActive: { color: color.gold },
  lastCard: {
    position: 'relative',
    height: { default: '34px', [SHORT]: 'var(--last-height, 28px)' },
    width: { default: '24px', [SHORT]: 'var(--last-width, 20px)' },
    flexShrink: 0,
    overflow: 'hidden',
    borderRadius: '3px',
    backgroundColor: color.boardPaper,
  },
  compactPlayers: {
    '--player-height': { default: null, [TIGHT]: '24px' },
    '--last-height': { default: null, [TIGHT]: '22px' },
    '--last-width': { default: null, [TIGHT]: '16px' },
  },
  compactDetail: {
    position: { default: null, [TIGHT]: 'absolute' },
    clipPath: { default: null, [TIGHT]: 'inset(50%)' },
  },
  compactActive: {
    color: { default: null, [TIGHT]: color.gold },
  },
  lastCardImage: {
    objectFit: 'contain',
  },
  // Holds the space before the first card, so names do not shift later.
  lastCardEmpty: {
    backgroundColor: 'transparent',
    borderWidth: '1px',
    borderStyle: 'dashed',
    borderColor: color.feltLine,
  },
});

function TimerDisplay({
  timerSeconds,
  turnDeadlineAt,
  turnRemainingMs,
  status,
  nowMs,
}: Pick<
  PlayerRailProps,
  'timerSeconds' | 'turnDeadlineAt' | 'turnRemainingMs' | 'status' | 'nowMs'
>) {
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    if (nowMs !== undefined || timerSeconds === null) return;
    const id = window.setInterval(() => setTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [nowMs, timerSeconds]);

  if (timerSeconds === null) return null;

  const paused = status === 'frozen' || status === 'saved';
  const baseNow = nowMs ?? tick;
  const remaining =
    paused && turnRemainingMs !== null && turnRemainingMs !== undefined
      ? turnRemainingMs
      : turnDeadlineAt
        ? new Date(turnDeadlineAt).getTime() - baseNow
        : timerSeconds * 1000;

  return (
    <span {...stylex.props(styles.timer, paused && styles.timerPaused)}>
      <span {...stylex.props(!paused && styles.srOnly)}>
        {paused ? 'Paused' : 'Timer'}
      </span>
      <span>{formatRemaining(remaining)}</span>
    </span>
  );
}

/**
 * The top of the game table: round, lines and the server-driven timer, then a
 * card per player with their chip, turn and last played card.
 */
export function PlayerRail({
  players,
  currentSeat,
  mySeat,
  round,
  sequences,
  lastPlayedCards = {},
  timerSeconds,
  turnDeadlineAt,
  turnRemainingMs,
  status,
  movePending = false,
  nowMs,
  settings,
  confirmation,
}: PlayerRailProps) {
  const compact = players.length > 2;
  const counts = useMemo(() => sequenceCounts(sequences), [sequences]);
  const teams = ([1, 2, 3] as const).filter((team) =>
    players.some((player) => player.team === team),
  );

  return (
    <header {...stylex.props(styles.header)}>
      <div {...stylex.props(styles.bar)}>
        {confirmation ?? (
          <span {...stylex.props(styles.brand)}>
            <span {...stylex.props(styles.brandMark)}>
              <GameIcon name="spade" size="24px" />
            </span>
            Fiveweave
          </span>
        )}
        <div {...stylex.props(styles.meta)}>
          <span>Round {round}</span>
          <span>
            <span aria-hidden>
              Lines {teams.map((team) => counts[team]).join(' – ')}
            </span>
            <span {...stylex.props(styles.srOnly)}>
              {`Lines: ${teams
                .map((team) => `${TEAM_META[team].name} ${counts[team]}`)
                .join(', ')}`}
            </span>
          </span>
          <TimerDisplay
            timerSeconds={timerSeconds}
            turnDeadlineAt={turnDeadlineAt}
            turnRemainingMs={turnRemainingMs}
            status={status}
            nowMs={nowMs}
          />
        </div>
        {settings}
      </div>

      <div {...stylex.props(styles.players, compact && styles.compactPlayers)}>
        {players.map((player) => {
          const last = lastPlayedCards[player.seat];
          const active = status === 'active' && player.seat === currentSeat;
          return (
            <div
              key={player.seat}
              aria-current={active || undefined}
              {...stylex.props(styles.player, active && styles.playerActive)}
            >
              <TeamChip team={player.team} size="var(--chip-size)" />
              <span {...stylex.props(styles.identity)}>
                <span
                  title={player.name}
                  {...stylex.props(
                    styles.name,
                    compact && active && styles.compactActive,
                  )}
                >
                  {player.name}
                </span>
                <span {...stylex.props(styles.srOnly)}>
                  Team {player.team}, {TEAM_META[player.team].name}
                </span>
                <span
                  {...stylex.props(
                    styles.detail,
                    compact && styles.compactDetail,
                    active && styles.detailActive,
                  )}
                >
                  {!active
                    ? `Seat ${player.seat + 1}`
                    : movePending
                      ? 'Playing…'
                      : player.seat === mySeat
                        ? 'Your turn'
                        : 'Current turn'}
                </span>
              </span>
              {last ? (
                <span {...stylex.props(styles.lastCard)}>
                  <Image
                    src={cardAssetPath(cardCode(last))}
                    alt={`${describeCard(last)} last played`}
                    fill
                    sizes="24px"
                    unoptimized
                    {...stylex.props(styles.lastCardImage)}
                  />
                </span>
              ) : (
                <span
                  aria-hidden
                  {...stylex.props(styles.lastCard, styles.lastCardEmpty)}
                />
              )}
            </div>
          );
        })}
      </div>
    </header>
  );
}
