'use client';

import {
  applyStreamItem,
  ruleViolationMessage,
  type GameStreamItem,
  type GameViewState,
} from '@sequence/client-state';
import type { Position } from '@sequence/game-logic';
import * as stylex from '@stylexjs/stylex';
import { useMutation } from '@tanstack/react-query';
import { useSubscription } from '@trpc/tanstack-react-query';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import type { DragEvent } from 'react';
import { useCallback, useEffect, useReducer, useState } from 'react';

import { Badge } from '@/components/badge.tsx';
import { buttonClassName } from '@/components/button.tsx';
import { TeamChip } from '@/components/team-chip.tsx';
import { useTRPC, useTRPCClient } from '@/lib/trpc/client.ts';
import {
  color,
  fontFamily,
  fontSize,
  fontWeight,
  radius,
  space,
} from '@/styles/tokens.stylex.ts';

import { ActiveGameControls } from './components/ActiveGameControls/ActiveGameControls.tsx';
import { BoardSettings } from './components/BoardSettings/BoardSettings.tsx';
import { CardHand } from './components/CardHand/CardHand.tsx';
import {
  buildChipRemovalMove,
  buildDeadCardTurnIn,
  buildDragPlacementMove,
  canDragChipForRemoval,
  dragHoverTarget,
  type DragIntent,
} from './components/controllers/drag-controller.ts';
import {
  buildTapMove,
  createTapSelection,
  deadCardIndexes,
  type TapSelection,
} from './components/controllers/tap-controller.ts';
import {
  initialChoiceSelection,
  SequenceChoice,
  toggleChoiceCell,
} from './components/GameBoard/components/SequenceChoice.tsx';
import { GameBoard } from './components/GameBoard/GameBoard.tsx';
import { useBoardView } from './components/GameBoard/useBoardView.ts';
import { GameOver } from './components/GameOver/GameOver.tsx';
import {
  HandoffScreen,
  visibleHandForSeat,
} from './components/HandoffScreen/HandoffScreen.tsx';
import { LobbyTeams } from './components/LobbyTeams/LobbyTeams.tsx';
import { PlayerRail } from './components/PlayerRail/PlayerRail.tsx';
import {
  ConnectionBanner,
  type ConnectionBannerState,
  ToastConfirmation,
  ToastViewport,
  useToastQueue,
} from './components/toasts.tsx';

type TrackedStreamItem = GameStreamItem | { data: GameStreamItem };
type PlayerCount = 2 | 3 | 4 | 6;
type RecoveryCursor = { seq: number; offset: 0 | 1 };

const STATUS_LABELS: Partial<Record<GameViewState['status'], string>> = {
  frozen: 'Game paused',
  saved: 'Game saved',
};

// Games start in round 1 with seat 0. The round goes up when play returns there.
const OPENING_TURN = '1:0';

// These never overlap, so each layout is decided by exactly one of them.
const WIDE = '@media (min-width: 900px) and (min-height: 501px)';
const SHORT = '@media (orientation: landscape) and (max-height: 500px)';
const SMALL =
  '@media (max-width: 899.98px) and (min-height: 501px) and (max-height: 760px)';

// A smaller rail leaves room for the third row of players.
const TIGHT = '@media (orientation: landscape) and (max-height: 389px)';

const styles = stylex.create({
  centerMain: {
    display: 'flex',
    minHeight: '100vh',
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xxl,
  },
  loadingMain: {
    display: 'flex',
    minHeight: '100vh',
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xxxl,
    fontSize: fontSize.sm,
    color: color.textFaint,
  },
  errorSection: {
    display: 'flex',
    width: '100%',
    maxWidth: '28rem',
    flexDirection: 'column',
    gap: space.lg,
    textAlign: 'center',
  },
  errorTitle: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    color: color.text,
  },
  errorBody: {
    marginBlockStart: space.sm,
    fontSize: fontSize.sm,
    color: color.textMuted,
  },
  errorActions: {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: space.sm,
  },
  // The table fills the window. One column on a phone; on a wide screen the
  // players and tools move beside the board; on a sideways phone everything but
  // the board moves to its right. Each layout reserves the height its other rows
  // need, so the hand stays in view and nothing that changes in a turn resizes
  // the board.
  gameMain: {
    '--hand-card': {
      default: '78px',
      [SMALL]: '62px',
      [SHORT]: 'var(--short-card, 62px)',
    },
    '--player-height': { default: '52px', [SMALL]: '44px', [SHORT]: '37px' },
    '--player-columns': {
      default: 'repeat(2, minmax(0, 1fr))',
      [WIDE]: 'minmax(0, 1fr)',
      // Two compact players fit even beside a quarter-turned board.
      [SHORT]: 'repeat(auto-fit, minmax(8rem, 1fr))',
    },
    '--tools-direction': { default: 'row', [WIDE]: 'column' },
    '--tools-align': { default: 'center', [WIDE]: 'flex-start' },
    '--tools-divider': { default: '0px', [WIDE]: '1px' },
    '--board-reserve': {
      default:
        'calc(315px + var(--drag-row) + var(--player-rows) * (var(--player-height) + 8px))',
      [SMALL]:
        'calc(293px + var(--drag-row) + var(--player-rows) * (var(--player-height) + 8px))',
      [WIDE]: 'calc(267px + var(--drag-row))',
      [SHORT]: '16px',
    },
    display: 'grid',
    minHeight: '100dvh',
    width: '100%',
    overflowX: 'clip',
    justifyContent: 'center',
    gridTemplateColumns: {
      default: 'minmax(0, 1fr)',
      [WIDE]:
        'minmax(11rem, 18rem) minmax(0, max(32rem, min(56vw, calc((100dvh - var(--board-reserve)) * var(--board-ratio))))) minmax(10rem, 18rem)',
      [SHORT]:
        'minmax(0, calc((100dvh - 8px) * var(--board-ratio))) minmax(17rem, 1fr)',
    },
    gridTemplateRows: {
      default: 'auto auto auto auto 1fr auto',
      [WIDE]: 'auto auto auto 1fr',
      [SHORT]: 'auto auto auto 1fr auto',
    },
    gridTemplateAreas: {
      default: '"bar" "players" "board" "guide" "hand" "tools"',
      [WIDE]:
        '"bar bar bar" "players board tools" "players guide tools" "players hand tools"',
      [SHORT]:
        '"board bar" "board players" "board guide" "board hand" "board tools"',
    },
    columnGap: { default: space.none, [WIDE]: space.xxxl, [SHORT]: space.lg },
    rowGap: { default: space.sm, [SHORT]: 'var(--short-gap, 4px)' },
    paddingBlock: '4px',
    paddingInline: {
      default: space.sm,
      '@media (min-width: 640px)': space.xl,
    },
    backgroundColor: color.feltDark,
    backgroundImage: `radial-gradient(ellipse at 49% 34%, ${color.felt}, ${color.feltDark} 76%)`,
    color: color.textOnDark,
  },
  // On the shortest tables three rows of seats need a single line each.
  // Keep the usual distance between cards even as the faces get smaller.
  tightTable: {
    // 257px covers the bar, three compact rows, guide, fan padding, tools and gaps.
    '--short-card': {
      default: null,
      [TIGHT]: 'clamp(45px, calc((100dvh - 257px) * 0.717), 62px)',
    },
    '--hand-slot': { default: null, [TIGHT]: '43.4px' },
    '--short-gap': { default: null, [TIGHT]: space.xxs },
  },
  railRows: (rows: string, dragRow: string, ratio: string) => ({
    '--player-rows': rows,
    '--drag-row': dragRow,
    '--board-ratio': ratio,
  }),
  // The block padding keeps the frame's outer edge clear of its neighbours.
  boardSection: {
    gridArea: 'board',
    minWidth: 0,
    paddingBlock: '4px',
    paddingInline: '4px',
    alignSelf: 'start',
    position: { default: 'static', [SHORT]: 'sticky' },
    insetBlockStart: { default: null, [SHORT]: '4px' },
  },
  guideRow: {
    gridArea: 'guide',
    display: 'flex',
    minWidth: 0,
    minHeight: '26px',
    flexDirection: 'column',
    justifyContent: 'center',
  },
  // Spend the surrounding grid gaps on a full-size dismiss target. Both
  // guidance and notices occupy the same row, even before an error arrives.
  playGuide: {
    marginBlock: {
      default: '-8px',
      [SHORT]: 'calc(-1 * var(--short-gap, 4px))',
    },
  },
  dragGuide: {
    flexDirection: { default: 'column', [SHORT]: 'row' },
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.xs,
  },
  message: { minWidth: 0, width: '100%' },
  playMessage: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    minHeight: '44px',
  },
  dragHint: {
    maxHeight: { default: null, [SHORT]: '44px' },
    whiteSpace: { default: 'nowrap', [SHORT]: 'normal' },
    fontSize: { default: '1.1rem', [SHORT]: '0.95rem' },
  },
  guide: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    textAlign: 'center',
    fontFamily: fontFamily.display,
    fontSize: '1.1rem',
    fontStyle: 'italic',
    lineHeight: 1.3,
    color: color.gold,
  },
  handArea: { gridArea: 'hand', minWidth: 0 },
  toolsArea: {
    gridArea: 'tools',
    minWidth: 0,
    alignSelf: { default: 'end', [WIDE]: 'center' },
  },
  statusRow: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: space.sm,
    rowGap: '2px',
    overflowWrap: 'anywhere',
    fontSize: fontSize.sm,
    color: color.textOnDark,
  },
  statusAnnouncement: {
    position: 'absolute',
    width: '1px',
    height: '1px',
    overflow: 'hidden',
    clipPath: 'inset(50%)',
  },
  dragBar: {
    marginInline: 'auto',
    display: { default: 'flex', [SHORT]: 'contents' },
    width: '100%',
    maxWidth: '32rem',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  chipLabel: { display: { default: 'inline', [SHORT]: 'none' } },
  playChip: {
    order: { default: 0, [SHORT]: -1 },
    flexShrink: 0,
    display: 'flex',
    minHeight: { default: '48px', [SHORT]: '44px' },
    alignItems: 'center',
    gap: space.sm,
    borderRadius: radius.md,
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: color.gold,
    backgroundColor: 'rgba(9,49,39,0.53)',
    paddingInline: { default: space.lg, [SHORT]: '7px' },
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    color: color.textOnDark,
    cursor: 'grab',
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineWidth: { default: '0', ':focus-visible': '2px' },
    outlineColor: color.textOnDark,
    outlineOffset: '2px',
  },
  discard: {
    display: 'flex',
    minHeight: { default: '48px', [SHORT]: '44px' },
    minWidth: { default: '112px', [SHORT]: 'auto' },
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    borderWidth: '1px',
    borderStyle: 'dashed',
    borderColor: color.feltMuted,
    backgroundColor: 'transparent',
    paddingInline: { default: space.lg, [SHORT]: '7px' },
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    color: color.feltMuted,
    cursor: 'pointer',
    transitionProperty: 'background-color, border-color, color',
    transitionDuration: '140ms',
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineWidth: { default: '0', ':focus-visible': '2px' },
    outlineColor: color.textOnDark,
    outlineOffset: '2px',
  },
  discardActive: {
    borderColor: color.gold,
    borderStyle: 'solid',
    backgroundColor: 'rgba(9,49,39,0.53)',
    color: color.gold,
  },
});

function reducer(
  state: GameViewState | null,
  item: GameStreamItem,
): GameViewState | null {
  return applyStreamItem(state, item);
}

function unwrapStreamItem(item: TrackedStreamItem): GameStreamItem {
  return 'data' in item ? item.data : item;
}

function asPlayerCount(count: number): PlayerCount {
  return count === 3 || count === 4 || count === 6 ? count : 2;
}

function isConflictError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'data' in error &&
    typeof error.data === 'object' &&
    error.data !== null &&
    'code' in error.data &&
    error.data.code === 'CONFLICT'
  );
}

function trpcErrorCode(error: unknown): string | undefined {
  if (
    typeof error === 'object' &&
    error !== null &&
    'data' in error &&
    typeof error.data === 'object' &&
    error.data !== null &&
    'code' in error.data &&
    typeof error.data.code === 'string'
  ) {
    return error.data.code;
  }
  return undefined;
}

function turnAnnouncement(state: GameViewState): string {
  if (!state.local && state.currentSeat === state.mySeat) return 'Your turn';
  const player = state.players.find((p) => p.seat === state.currentSeat);
  return `${player?.name ?? `Seat ${state.currentSeat + 1}`}'s turn`;
}

/** What the player can do next, in a line between the board and the hand. */
function guidance(
  state: GameViewState,
  selection: TapSelection | null,
  movePending: boolean,
): string {
  if (movePending) return 'Playing your move';
  if (!state.local && state.currentSeat !== state.mySeat) {
    const player = state.players.find((p) => p.seat === state.currentSeat);
    return `Waiting for ${player?.name ?? `Seat ${state.currentSeat + 1}`}`;
  }
  if (state.mode === 'drag') return 'Drag your chip to a space';
  if (!selection) return 'Choose a card';
  if (selection.validTargets.length === 0) return 'No open space for this card';
  return selection.moveType === 'removeChip'
    ? 'Choose a gold chip to remove'
    : 'Choose a gold space';
}

/** Keeps the page behind the felt green where a phone shows past its edges. */
function useFeltPage() {
  useEffect(() => {
    const previous = document.body.style.backgroundColor;
    document.body.style.backgroundColor = '#123e34';
    return () => {
      document.body.style.backgroundColor = previous;
    };
  }, []);
}

// Only mounted after a live snapshot. Reloading opens a new socket with
// current cookies and clears the previous hand. An initial denial never loops.
function RecoverGameAccess({ gameId }: { gameId: string }) {
  const client = useTRPCClient();
  const [failure, setFailure] = useState<string>();
  useEffect(() => {
    let active = true;
    void client.game.access.query({ gameId }).then(
      () => {
        if (active) window.location.reload();
      },
      (error: unknown) => {
        if (active) setFailure(trpcErrorCode(error) ?? 'NETWORK');
      },
    );
    return () => {
      active = false;
    };
  }, [client, gameId]);
  if (failure) return <GameLoadError gameId={gameId} errorCode={failure} />;
  return (
    <main {...stylex.props(styles.centerMain)}>
      <output>Checking game access…</output>
    </main>
  );
}

function GameLoadError({
  gameId,
  errorCode,
}: {
  gameId: string;
  errorCode?: string;
}) {
  const removed = errorCode === 'SEAT_REMOVED';
  const isAuthzError =
    errorCode === 'UNAUTHORIZED' || errorCode === 'FORBIDDEN';
  const loginHref = `/login?next=${encodeURIComponent(`/game/${gameId}`)}`;

  return (
    <main {...stylex.props(styles.centerMain)}>
      <section {...stylex.props(styles.errorSection)}>
        <div>
          <h1 {...stylex.props(styles.errorTitle)}>Game unavailable</h1>
          <p {...stylex.props(styles.errorBody)}>
            {removed
              ? 'The host removed your seat. Open the invite to join again.'
              : errorCode === 'NOT_FOUND'
                ? 'This game is no longer available.'
                : isAuthzError
                  ? 'Log in with the account that created or joined this game.'
                  : 'The game stream could not start. Try again in a moment.'}
          </p>
        </div>
        <div {...stylex.props(styles.errorActions)}>
          {isAuthzError ? (
            <Link
              href={loginHref}
              className={buttonClassName({ variant: 'primary' })}
            >
              Log in
            </Link>
          ) : !removed && errorCode !== 'NOT_FOUND' ? (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className={buttonClassName({ variant: 'primary' })}
            >
              Retry
            </button>
          ) : null}
          <Link
            href="/dashboard"
            className={buttonClassName({ variant: 'secondary' })}
          >
            Dashboard
          </Link>
        </div>
      </section>
    </main>
  );
}

function GameRoutePlaceholder({
  state,
  connection,
  onConflictRecovery,
}: {
  state: GameViewState;
  connection: ConnectionBannerState;
  onConflictRecovery: () => void;
}) {
  const trpc = useTRPC();
  const router = useRouter();
  const { toasts, success, pushToast, dismissToast } = useToastQueue();
  const { largeFaces, rotation, chooseFaces, rotate } = useBoardView();
  useFeltPage();
  const [selectedCardIndex, setSelectedCardIndex] = useState<number | null>(
    null,
  );
  const [dragIntent, setDragIntent] = useState<DragIntent | null>(null);
  const [dragHoverPosition, setDragHoverPosition] = useState<Position | null>(
    null,
  );
  const clearDrag = useCallback(() => {
    setDragIntent(null);
    setDragHoverPosition(null);
  }, []);
  const [choiceCells, setChoiceCells] = useState<Position[]>(
    initialChoiceSelection(state.pendingChoice),
  );
  // Only the creator’s opening hand starts visible. A rematch can put the
  // other player in seat zero, so check who starts before revealing it.
  const turn = `${state.round}:${state.currentSeat}`;
  const [revealedTurn, setRevealedTurn] = useState(() =>
    state.players.some((player) => player.seat === 0 && player.isCreator)
      ? OPENING_TURN
      : null,
  );
  const handoffVisible =
    state.local && state.status !== 'finished' && turn !== revealedTurn;
  const activeSeat = state.local ? state.currentSeat : state.mySeat;
  const activeHand = visibleHandForSeat({
    local: state.local,
    localHands: state.localHands,
    fallbackHand: state.hand,
    seat: activeSeat,
    veiled: handoffVisible,
  });

  function revealHandoff() {
    setRevealedTurn(turn);
    setSelectedCardIndex(null);
    clearDrag();
  }

  function notifyGameError(error: unknown) {
    if (isConflictError(error)) onConflictRecovery();
    pushToast({
      tone: 'error',
      title: 'Move blocked',
      detail: isConflictError(error)
        ? 'Game changed. Refreshing state.'
        : ruleViolationMessage(error),
    });
  }

  const makeMove = useMutation(
    trpc.game.makeMove.mutationOptions({
      onSuccess: () => {
        pushToast({ tone: 'success', title: 'Move played' });
        setSelectedCardIndex(null);
        clearDrag();
      },
      onError: notifyGameError,
    }),
  );
  const turnInDeadCard = useMutation(
    trpc.game.turnInDeadCard.mutationOptions({
      onSuccess: () => {
        pushToast({ tone: 'success', title: 'Card swapped' });
        clearDrag();
      },
      onError: notifyGameError,
    }),
  );
  const chooseSequenceCells = useMutation(
    trpc.game.chooseSequenceCells.mutationOptions({
      onSuccess: (_, { cells }) => {
        pushToast({ tone: 'success', title: 'Line locked' });
        // The stream may have already pinned the chip for a crossing line.
        setChoiceCells((current) =>
          current.length === cells.length &&
          current.every((cell, index) => cell === cells[index])
            ? []
            : current,
        );
      },
      onError: notifyGameError,
    }),
  );
  const rematch = useMutation(
    trpc.game.rematch.mutationOptions({
      onSuccess: (result) => router.push(`/game/${result.gameId}`),
      onError: (error) =>
        pushToast({
          tone: 'error',
          title: 'Rematch unavailable',
          detail:
            trpcErrorCode(error) === 'BAD_REQUEST'
              ? error.message
              : ruleViolationMessage(error),
        }),
    }),
  );
  const saveAndExit = useMutation(
    trpc.game.saveAndExit.mutationOptions({
      onSuccess: () => {
        window.setTimeout(() => router.push('/dashboard'), 350);
      },
      onError: (error) => {
        if (isConflictError(error)) onConflictRecovery();
        pushToast({
          tone: 'error',
          title: 'Save failed',
          detail: isConflictError(error)
            ? 'Game changed. Refreshing state.'
            : ruleViolationMessage(error),
        });
      },
    }),
  );
  const concede = useMutation(
    trpc.game.concede.mutationOptions({
      onSuccess: () => {
        pushToast({ tone: 'success', title: 'Game conceded' });
      },
      onError: (error) => {
        if (isConflictError(error)) onConflictRecovery();
        pushToast({
          tone: 'error',
          title: 'Concede failed',
          detail: isConflictError(error)
            ? 'Game changed. Refreshing state.'
            : ruleViolationMessage(error),
        });
      },
    }),
  );
  const pendingChoiceKey = state.pendingChoice
    ? `${state.pendingChoice.seat}:${state.pendingChoice.cells.join('|')}:${
        state.pendingChoice.placed ?? ''
      }`
    : 'none';
  useEffect(() => {
    setChoiceCells(initialChoiceSelection(state.pendingChoice));
  }, [pendingChoiceKey, state.pendingChoice]);
  const myTeam =
    state.teams[activeSeat] ??
    state.players.find((player) => player.seat === activeSeat)?.team ??
    1;
  const pendingChoice = state.pendingChoice;
  const gameFinished = state.status === 'finished';
  // The stream can advance the turn before the mutation settles.
  const movePending =
    (state.local || state.currentSeat === state.mySeat) &&
    ((makeMove.isPending && makeMove.variables.version === state.version) ||
      (turnInDeadCard.isPending &&
        turnInDeadCard.variables.version === state.version));
  const statusLabel =
    STATUS_LABELS[saveAndExit.isSuccess ? 'saved' : state.status] ??
    (handoffVisible ? 'Pass device' : null);
  const hasGuideRow = !gameFinished && !pendingChoice;
  const canMakeBoardMove = hasGuideRow && !statusLabel;
  const tapSelection =
    state.mode === 'tap' && canMakeBoardMove
      ? createTapSelection({
          hand: activeHand,
          board: state.board,
          team: myTeam,
          selectedIndex: selectedCardIndex,
        })
      : null;
  const defaultModeDeadCards =
    state.mode === 'tap' ? deadCardIndexes(activeHand, state.board) : [];
  const choosingSequence = pendingChoice?.seat === activeSeat;
  const activePlayerName =
    state.players.find((player) => player.seat === activeSeat)?.name ??
    `Seat ${activeSeat + 1}`;
  const choiceActorName =
    state.players.find((player) => player.seat === pendingChoice?.seat)?.name ??
    `Seat ${(pendingChoice?.seat ?? 0) + 1}`;
  const dragMode = state.mode === 'drag' && canMakeBoardMove;
  // A pause can unmount the dragged chip before its dragend event fires.
  useEffect(() => {
    if (!dragMode) clearDrag();
  }, [dragMode, clearDrag]);
  const submitMove = (move: ReturnType<typeof buildDragPlacementMove>) => {
    if (!move) return;
    makeMove.mutate({
      gameId: state.gameId,
      version: state.version,
      move,
    });
  };
  const handleDiscardDrop = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault();
    if (!dragMode || !dragIntent) return;
    if (dragIntent.kind === 'removeChip') {
      submitMove(
        buildChipRemovalMove(state.board, dragIntent.position, myTeam),
      );
    }
    if (dragIntent.kind === 'turnInDeadCard') {
      const card = buildDeadCardTurnIn(
        activeHand,
        state.board,
        dragIntent.index,
      );
      if (card) {
        turnInDeadCard.mutate({
          gameId: state.gameId,
          version: state.version,
          card,
        });
      }
    }
    clearDrag();
  };

  const hasNotice = toasts.some((toast) => toast.tone !== 'success');
  const tableProps = stylex.props(
    styles.gameMain,
    state.players.length > 2 && styles.tightTable,
    styles.railRows(
      String(Math.ceil(state.players.length / 2)),
      state.mode === 'drag' ? '56px' : '0px',
      rotation % 180 === 0 ? '0.717' : '1.395',
    ),
  );

  return (
    <main className={tableProps.className} style={tableProps.style}>
      <PlayerRail
        players={state.players}
        currentSeat={state.currentSeat}
        mySeat={state.local ? undefined : state.mySeat}
        round={state.round}
        sequences={state.sequences}
        lastPlayedCards={state.lastPlayedCards}
        timerSeconds={state.timerSeconds}
        turnDeadlineAt={state.turnDeadlineAt}
        turnRemainingMs={state.turnRemainingMs}
        status={state.status}
        movePending={movePending}
        confirmation={
          connection !== 'live' ? (
            <ConnectionBanner compact state={connection} />
          ) : hasNotice && statusLabel && !handoffVisible ? (
            <span aria-hidden {...stylex.props(styles.statusRow)}>
              <Badge tone={state.status === 'frozen' ? 'frozen' : 'felt'}>
                {statusLabel}
              </Badge>
            </span>
          ) : success ? (
            <ToastConfirmation toast={success} onDismiss={dismissToast} />
          ) : null
        }
        settings={
          <BoardSettings largeFaces={largeFaces} onChooseFaces={chooseFaces} />
        }
      />

      <section {...stylex.props(styles.boardSection)}>
        <GameBoard
          board={state.board}
          largeFaces={largeFaces}
          rotation={rotation}
          validTargets={tapSelection?.validTargets}
          hoverPosition={
            dragMode ? dragHoverTarget(dragIntent, dragHoverPosition) : null
          }
          winningCells={state.sequences
            .filter((sequence) => sequence.team === state.winnerTeam)
            .flatMap((sequence) => sequence.cells)}
          pendingChoiceCells={state.pendingChoice?.cells}
          choiceSelectedCells={choosingSequence ? choiceCells : []}
          canDragCell={(position) =>
            dragMode && canDragChipForRemoval(state.board, position, myTeam)
          }
          onCellSelect={(position) => {
            if (choosingSequence && pendingChoice) {
              setChoiceCells((current) =>
                toggleChoiceCell(current, position, pendingChoice),
              );
              return;
            }
            if (!canMakeBoardMove) return;
            const move = buildTapMove(tapSelection, position);
            submitMove(move);
          }}
          onCellDragStart={(position) => {
            if (!dragMode) return;
            if (!canDragChipForRemoval(state.board, position, myTeam)) return;
            setDragIntent({ kind: 'removeChip', position });
          }}
          onCellDragEnd={clearDrag}
          onCellDragOver={(position) => {
            if (!dragMode) return;
            setDragHoverPosition(dragHoverTarget(dragIntent, position));
          }}
          onCellDrop={(position) => {
            if (!dragMode || dragIntent?.kind !== 'place') return;
            submitMove(buildDragPlacementMove(position));
          }}
        />
      </section>

      <div
        {...stylex.props(
          styles.guideRow,
          hasGuideRow && styles.playGuide,
          dragMode && styles.dragGuide,
        )}
      >
        <div
          {...stylex.props(styles.message, hasGuideRow && styles.playMessage)}
        >
          <ToastViewport toasts={toasts} onDismiss={dismissToast} />
          {/* While an error occupies the row, the header or handoff panel
              shows the status and this live region still announces it. */}
          <output
            aria-live="polite"
            aria-atomic="true"
            {...stylex.props(
              statusLabel && !hasNotice
                ? styles.statusRow
                : styles.statusAnnouncement,
            )}
          >
            {statusLabel ? (
              <Badge tone={state.status === 'frozen' ? 'frozen' : 'felt'}>
                {statusLabel}
              </Badge>
            ) : gameFinished ? (
              'Game finished'
            ) : movePending ? (
              'Playing move…'
            ) : (
              turnAnnouncement(state)
            )}
            {!state.local && state.status === 'frozen' ? (
              <span>Play resumes when everyone reconnects.</span>
            ) : null}
          </output>
          {!canMakeBoardMove || hasNotice ? null : (
            <p
              // The status above already announces turns and pending moves.
              aria-live={tapSelection && !movePending ? 'polite' : 'off'}
              {...stylex.props(styles.guide, dragMode && styles.dragHint)}
            >
              {guidance(state, tapSelection, movePending)}
            </p>
          )}
        </div>
        {dragMode ? (
          <section {...stylex.props(styles.dragBar)}>
            <button
              type="button"
              draggable
              aria-label="Drag chip to board"
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = 'copyMove';
                event.dataTransfer.setData('text/plain', 'chip');
                setDragIntent({ kind: 'place' });
              }}
              onDragEnd={clearDrag}
              {...stylex.props(styles.playChip)}
            >
              <TeamChip team={myTeam} size="28px" />
              <span {...stylex.props(styles.chipLabel)}>Play chip</span>
            </button>
            <button
              type="button"
              aria-label="Discard"
              data-active={
                dragIntent?.kind === 'removeChip' ||
                dragIntent?.kind === 'turnInDeadCard'
              }
              onDragOver={(event) => {
                if (!dragIntent) return;
                event.preventDefault();
              }}
              onDrop={handleDiscardDrop}
              {...stylex.props(
                styles.discard,
                (dragIntent?.kind === 'removeChip' ||
                  dragIntent?.kind === 'turnInDeadCard') &&
                  styles.discardActive,
              )}
            >
              Discard
            </button>
          </section>
        ) : null}

        {gameFinished ? (
          <GameOver
            winnerTeam={state.winnerTeam}
            endReason={state.endReason}
            concededTeam={state.concededTeam}
            players={state.players}
            isRematching={rematch.isPending}
            onRematch={() => rematch.mutate({ gameId: state.gameId })}
          />
        ) : null}

        {!gameFinished && pendingChoice ? (
          <SequenceChoice
            pendingChoice={pendingChoice}
            selectedCells={choiceCells}
            isActor={choosingSequence}
            actorName={choiceActorName}
            isSubmitting={chooseSequenceCells.isPending}
            onToggleCell={(cell) =>
              setChoiceCells((current) =>
                toggleChoiceCell(current, cell, pendingChoice),
              )
            }
            onConfirm={(cells) =>
              chooseSequenceCells.mutate({
                gameId: state.gameId,
                version: state.version,
                cells,
              })
            }
          />
        ) : null}
      </div>

      <div {...stylex.props(styles.handArea)}>
        {!gameFinished && handoffVisible ? (
          <HandoffScreen
            key={turn}
            playerName={activePlayerName}
            lastMoveLabel={state.lastMove?.label}
            onReveal={revealHandoff}
          />
        ) : null}

        {!gameFinished && !handoffVisible ? (
          <CardHand
            hand={activeHand}
            mode={state.mode}
            selectedIndex={selectedCardIndex}
            deadCardIndexes={defaultModeDeadCards}
            onSelectCard={(_, index) =>
              setSelectedCardIndex((current) =>
                current === index ? null : index,
              )
            }
            onCardDragStart={
              dragMode
                ? (card, index) =>
                    setDragIntent({ kind: 'turnInDeadCard', card, index })
                : undefined
            }
            onCardDragEnd={clearDrag}
          />
        ) : null}
      </div>

      <div {...stylex.props(styles.toolsArea)}>
        <ActiveGameControls
          viewOnly={gameFinished || handoffVisible}
          turnSeat={state.currentSeat}
          isSaving={saveAndExit.isPending}
          isConceding={concede.isPending}
          onRotate={rotate}
          onSaveAndExit={() =>
            saveAndExit.mutate({ gameId: state.gameId, version: state.version })
          }
          onConcede={() =>
            concede.mutate({ gameId: state.gameId, version: state.version })
          }
        />
      </div>
    </main>
  );
}

export default function GamePage() {
  const params = useParams<{ id: string }>();
  const gameId = params.id;
  const trpc = useTRPC();
  const [state, dispatch] = useReducer(reducer, null);
  const [connectionState, setConnectionState] =
    useState<ConnectionBannerState>('connecting');
  const [recoveryCursor, setRecoveryCursor] = useState<RecoveryCursor | null>(
    null,
  );
  const setTeam = useMutation(trpc.game.setTeam.mutationOptions());
  const kick = useMutation(trpc.game.kick.mutationOptions());
  const randomizeTeams = useMutation(
    trpc.game.randomizeTeams.mutationOptions(),
  );
  const start = useMutation(trpc.game.start.mutationOptions());

  const subscription = useSubscription(
    trpc.game.onGameEvent.subscriptionOptions(
      recoveryCursor
        ? {
            gameId,
            lastEventId: Math.max(
              0,
              recoveryCursor.seq - recoveryCursor.offset,
            ),
          }
        : { gameId },
      {
        onStarted: () => setConnectionState('live'),
        onData: (item) => {
          dispatch(unwrapStreamItem(item as unknown as TrackedStreamItem));
          setConnectionState('live');
        },
        onError: () => setConnectionState('error'),
        onConnectionStateChange: (next) => {
          if (next.state === 'connecting') {
            setConnectionState(state ? 'reconnecting' : 'connecting');
          }
          if (next.state === 'idle') setConnectionState('reconnecting');
        },
      },
    ),
  );

  const connection =
    subscription.status === 'error' ? 'error' : connectionState;
  const subscriptionErrorCode = trpcErrorCode(subscription.error);
  if (state && subscription.status === 'error') {
    if (
      subscriptionErrorCode === 'FORBIDDEN' ||
      subscriptionErrorCode === 'UNAUTHORIZED'
    ) {
      return <RecoverGameAccess key={gameId} gameId={gameId} />;
    }
    if (subscriptionErrorCode === 'NOT_FOUND') {
      return (
        <GameLoadError gameId={gameId} errorCode={subscriptionErrorCode} />
      );
    }
  }
  if (
    state?.status === 'lobby' &&
    !state.players.some((player) => player.seat === state.mySeat)
  ) {
    return <GameLoadError gameId={gameId} errorCode="SEAT_REMOVED" />;
  }
  const showInitialLoadError = !state && subscription.status === 'error';
  const isMutating =
    setTeam.isPending ||
    kick.isPending ||
    randomizeTeams.isPending ||
    start.isPending;

  return (
    <>
      {(!state || state.status === 'lobby') && !showInitialLoadError ? (
        <ConnectionBanner state={connection} />
      ) : null}
      {state?.status === 'lobby' ? (
        <LobbyTeams
          inviteCode={state.inviteCode}
          playerCount={asPlayerCount(state.playerCount)}
          mode={state.mode}
          timerSeconds={state.timerSeconds}
          players={state.players}
          mySeat={state.mySeat}
          isMutating={isMutating}
          onJoinTeam={(team) =>
            setTeam.mutate({ gameId, targetSeat: state.mySeat, team })
          }
          onKick={(seat) => kick.mutate({ gameId, targetSeat: seat })}
          onRandomize={() => randomizeTeams.mutate({ gameId })}
          onStart={() => start.mutate({ gameId })}
          onCopyInvite={async () => {
            const inviteUrl = `${window.location.origin}/join/${state.inviteCode}`;
            await navigator.clipboard?.writeText(inviteUrl);
          }}
        />
      ) : state ? (
        <GameRoutePlaceholder
          connection={connection}
          state={state}
          onConflictRecovery={() =>
            setRecoveryCursor((current) => ({
              seq: state.lastSeq,
              offset:
                current?.seq === state.lastSeq && current.offset === 0 ? 1 : 0,
            }))
          }
        />
      ) : showInitialLoadError ? (
        <GameLoadError gameId={gameId} errorCode={subscriptionErrorCode} />
      ) : (
        <main {...stylex.props(styles.loadingMain)}>Loading game…</main>
      )}
    </>
  );
}
