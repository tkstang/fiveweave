import {
  boardFace,
  describeCard,
  type GameViewState,
} from '@sequence/client-state';
import type { Card, Move, Position, Team } from '@sequence/game-logic';
import { isOneEyedJack } from '@sequence/game-logic';
import { useMutation } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import type { PanGesture } from 'react-native-gesture-handler';

import { useTRPC } from '../../api/client.ts';
import { mapTRPCErrorToPolicy } from '../../api/error-policy.ts';
import { HomeRoute } from '../../auth/home-route.ts';
import { Button } from '../../components/Button.tsx';
import { ConnectionBanner } from '../../components/ConnectionBanner.tsx';
import { PageHeader } from '../../components/PageHeader.tsx';
import { Screen } from '../../components/Screen.tsx';
import { Text } from '../../components/Text.tsx';
import {
  ActiveGameControls,
  CONTROLS_HEIGHT,
} from '../../game/ActiveGameControls.tsx';
import { CardHand, HAND_HEIGHT } from '../../game/CardHand/CardHand.tsx';
import { useDeadCardControls } from '../../game/DeadCardControls.tsx';
import { DragLayer } from '../../game/drag/DragLayer.tsx';
import type { GameFeedback } from '../../game/feedback/toasts.ts';
import {
  collectTurnNotifications,
  type StreamEventNotification,
} from '../../game/feedback/turn-notifications.ts';
import {
  GameBoard,
  useBoardRotation,
} from '../../game/GameBoard/GameBoard.tsx';
import { createBoardLayoutMap } from '../../game/GameBoard/layout-map.ts';
import { createBoardSpotlight } from '../../game/GameBoard/spotlight.ts';
import { GameHeader } from '../../game/GameHeader.tsx';
import { GameOver } from '../../game/GameOver.tsx';
import {
  HandoffScreen,
  visibleHandForSeat,
} from '../../game/HandoffScreen.tsx';
import { LobbyTeams, type LobbyPlayerCount } from '../../game/LobbyTeams.tsx';
import { PlayerRail } from '../../game/PlayerRail/PlayerRail.tsx';
import {
  SequenceChoiceSheet,
  type SequenceChoiceSubmit,
} from '../../game/SequenceChoiceSheet.tsx';
import { useMoveSubmit } from '../../game/use-move-submit.ts';
import { useGameStream } from '../../realtime/use-game-stream.ts';
import { testId } from '../../test/test-ids.ts';
import { nativeDisplayFont } from '../../theme/native-tokens.ts';
import { useTheme } from '../../theme/use-theme.ts';

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

function isLobbyPlayerCount(value: number): value is LobbyPlayerCount {
  return value === 2 || value === 3 || value === 4 || value === 6;
}

function mutationMessage(error: unknown): string {
  const policy = mapTRPCErrorToPolicy(error);
  if (policy === 'not-participant') {
    return 'You are not allowed to change this lobby.';
  }
  if (policy === 'refetch-feedback') {
    return 'The lobby changed. Live updates will refresh it.';
  }
  if (policy === 'backoff-toast') {
    return 'Too many requests. Wait a moment and try again.';
  }
  if (policy === 'redirect-login') {
    return 'Sign in or rejoin this game to continue.';
  }
  return error instanceof Error ? error.message : 'Could not update lobby.';
}

function lifecycleMutationMessage(error: unknown): string {
  const policy = mapTRPCErrorToPolicy(error);
  if (policy === 'not-participant') {
    return 'You are not allowed to update this game.';
  }
  if (policy === 'refetch-feedback') {
    return 'Game changed. Live updates will refresh it.';
  }
  if (policy === 'backoff-toast') {
    return 'Too many requests. Wait a moment and try again.';
  }
  if (policy === 'redirect-login') {
    return 'Sign in or rejoin this game to continue.';
  }
  return error instanceof Error ? error.message : 'Could not update game.';
}

function rematchMutationMessage(error: unknown): string {
  const policy = mapTRPCErrorToPolicy(error);
  if (policy === 'not-participant') {
    return 'You are not allowed to rematch this game.';
  }
  if (policy === 'refetch-feedback') {
    return 'Rematch unavailable. This game is not finished yet.';
  }
  if (policy === 'backoff-toast') {
    return 'Too many requests. Wait a moment and try again.';
  }
  if (policy === 'redirect-login') {
    return 'Sign in or rejoin this game to rematch.';
  }
  return error instanceof Error ? error.message : 'Could not start a rematch.';
}

function cardSymbol(card: Card): string {
  const face = boardFace(card);
  return `${face.rank}${face.suit}`;
}

function teamForSeat(view: GameViewState): Team | null {
  const team = view.teams[view.mySeat];
  if (team !== undefined) return team;
  return (
    view.players.find((player) => player.seat === view.mySeat)?.team ?? null
  );
}

function disconnectedPlayerName(view: GameViewState): string | null {
  return view.players.find((player) => !player.connected)?.name ?? null;
}

function hapticType(feedback: GameFeedback): Haptics.NotificationFeedbackType {
  if (feedback.haptic === 'success') {
    return Haptics.NotificationFeedbackType.Success;
  }
  if (feedback.haptic === 'warning') {
    return Haptics.NotificationFeedbackType.Warning;
  }
  return Haptics.NotificationFeedbackType.Error;
}

function triggerNotificationFeedback(feedback: GameFeedback): void {
  void Haptics.notificationAsync(hapticType(feedback)).catch(() => undefined);
}

function formatExpiry(expiresAt: string | null | undefined) {
  if (!expiresAt) return null;
  const expires = new Date(expiresAt);
  if (Number.isNaN(expires.getTime())) return null;
  const label = new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(expires);
  return expires.getTime() <= Date.now()
    ? `Expired ${label}`
    : `Expires ${label}`;
}

function Placeholder({ title, view }: { title: string; view: GameViewState }) {
  const { colors } = useTheme();

  return (
    <View style={styles.placeholder} testID={testId('game', 'placeholder')}>
      <Text style={[styles.placeholderTitle, { color: colors.text }]}>
        {title}
      </Text>
      <Text style={[styles.placeholderBody, { color: colors.textMuted }]}>
        This game state is live. The full mobile surface lands in a later phase.
      </Text>
      <Text style={[styles.placeholderMeta, { color: colors.textMuted }]}>
        Version {view.version}
      </Text>
    </View>
  );
}

// Games start in round 1 with seat 0. The round goes up when play returns there.
const OPENING_TURN = '1:0';
const PLAY_TOP_PADDING = 6;
const STACK_GAP = 6;
// One guidance line, or two of the smaller lines longer messages use.
const GUIDE_HEIGHT = 32;
// Everything under the board that should stay in view with it.
const BELOW_BOARD = GUIDE_HEIGHT + HAND_HEIGHT + STACK_GAP + CONTROLS_HEIGHT;

function ActiveGameView({
  gameId,
  interactionDisabled = false,
  viewportHeight,
  view,
}: {
  gameId: string;
  interactionDisabled?: boolean;
  viewportHeight: number;
  view: GameViewState;
}) {
  const { colors } = useTheme();
  const trpc = useTRPC();
  const router = useRouter();
  const home = useContext(HomeRoute);
  const [boardTop, setBoardTop] = useState<number | null>(null);
  const [selectedCard, setSelectedCard] = useState<Card | null>(null);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [lifecycleError, setLifecycleError] = useState<string | null>(null);
  const [choiceError, setChoiceError] = useState<string | null>(null);
  const [choiceHighlightedCells, setChoiceHighlightedCells] = useState<
    Position[]
  >([]);
  const moveSubmit = useMoveSubmit({ gameId, view });
  const deadCardControls = useDeadCardControls({ gameId, view });
  const chooseSequenceCells = useMutation(
    trpc.game.chooseSequenceCells.mutationOptions({
      onError(error: unknown) {
        setChoiceError(mutationMessage(error));
      },
    }),
  );
  const saveAndExit = useMutation(trpc.game.saveAndExit.mutationOptions());
  const concede = useMutation(trpc.game.concede.mutationOptions());
  const { rotation, rotateButton } = useBoardRotation();
  const boardLayoutMap = useMemo(() => createBoardLayoutMap(), []);
  const currentPlayer = view.players.find(
    (player) => player.seat === view.currentSeat,
  );
  const currentTeam = teamForSeat(view);
  const myTurn = view.currentSeat === view.mySeat;
  const dragMode = view.mode === 'drag';
  const pendingChoice = view.pendingChoice;
  // The lock can arrive before the draw, next turn or crossing choice.
  // Keep the hand disabled until the stream advances past this run.
  const placed = pendingChoice?.placed;
  const choiceLocked =
    pendingChoice &&
    placed &&
    view.sequences.some(
      (line) =>
        line.cells.includes(placed) &&
        line.cells.every((cell) => pendingChoice.cells.includes(cell)),
    );
  const lifecyclePending = saveAndExit.isPending || concede.isPending;
  const selectionDisabled =
    interactionDisabled ||
    pendingChoice !== undefined ||
    !myTurn ||
    lifecyclePending ||
    deadCardControls.submitting ||
    moveSubmit.selectedCardDisabled ||
    !moveSubmit.canSubmit;
  const dragEnabled = dragMode && !selectionDisabled;
  const spotlight = useMemo(
    () =>
      createBoardSpotlight({
        board: view.board,
        currentTeam,
        selectedCard: selectionDisabled || dragMode ? null : selectedCard,
      }),
    [currentTeam, dragMode, selectedCard, selectionDisabled, view.board],
  );

  useEffect(() => {
    if (
      (selectionDisabled ||
        selectedIndex === null ||
        selectedIndex >= view.hand.length) &&
      (selectedCard !== null || selectedIndex !== null)
    ) {
      setSelectedCard(null);
      setSelectedIndex(null);
    }
  }, [selectedCard, selectedIndex, selectionDisabled, view.hand.length]);

  useEffect(() => {
    if (!pendingChoice) {
      setChoiceError(null);
      setChoiceHighlightedCells([]);
    }
  }, [pendingChoice]);

  const handleChooseSequence = ({ cells, version }: SequenceChoiceSubmit) => {
    setChoiceError(null);
    chooseSequenceCells.mutate({ cells, gameId, version });
  };
  const handleSaveAndExit = async ({ version }: { version: number }) => {
    setLifecycleError(null);
    try {
      await saveAndExit.mutateAsync({ gameId, version });
      router.replace(home);
    } catch (error) {
      setLifecycleError(lifecycleMutationMessage(error));
    }
  };
  const handleConcede = async ({ version }: { version: number }) => {
    setLifecycleError(null);
    try {
      await concede.mutateAsync({ gameId, version });
    } catch (error) {
      setLifecycleError(lifecycleMutationMessage(error));
    }
  };

  const handleCellPress = async (position: Position) => {
    if (
      !myTurn ||
      !moveSubmit.canSubmit ||
      !selectedCard ||
      !spotlight.targets.has(position)
    ) {
      return;
    }

    const move: Move = isOneEyedJack(selectedCard)
      ? { card: selectedCard, position, type: 'removeChip' }
      : { card: selectedCard, position, type: 'place' };
    const submitted = await moveSubmit.submitMove(move);
    if (submitted) {
      setSelectedCard(null);
      setSelectedIndex(null);
    }
  };
  const handleDragDrop = async (position: Position) => {
    if (!dragEnabled || selectedCard === null) return;

    const move: Move = isOneEyedJack(selectedCard)
      ? { position, type: 'removeChip' }
      : { position, type: 'place' };
    const submitted = await moveSubmit.submitMove(move);
    if (submitted) {
      setSelectedCard(null);
      setSelectedIndex(null);
    }
  };
  const guidance = moveSubmit.submitting
    ? 'Playing your move'
    : interactionDisabled
      ? 'Play resumes when everyone is back'
      : deadCardControls.submitting
        ? 'Turning in your card'
        : !myTurn
          ? `Waiting for ${currentPlayer?.name ?? 'the current player'}`
          : !selectedCard
            ? 'Choose a card'
            : dragMode
              ? `Drag ${cardSymbol(selectedCard)} onto the board`
              : !spotlight.active
                ? 'No open space for this card'
                : isOneEyedJack(selectedCard)
                  ? 'Choose a gold chip to remove'
                  : 'Choose a gold space';
  // What just happened takes the guidance line until the next action.
  const busy =
    moveSubmit.submitting ||
    deadCardControls.submitting ||
    interactionDisabled ||
    pendingChoice !== undefined;
  const feedback = busy
    ? null
    : (deadCardControls.feedback ?? moveSubmit.feedback);
  const message =
    lifecycleError ??
    feedback?.message ??
    (choiceLocked ? 'Line locked' : null);
  const failed = lifecycleError !== null || feedback?.tone === 'error';

  const renderSurface = (layer?: ReactNode, handGesture?: PanGesture) => (
    <View
      // This offset includes the players and the gap below them, but excludes
      // transient notices above the stack. Measure it once so nothing can
      // resize the board mid-turn.
      onLayout={({ nativeEvent: { layout } }) => {
        if (!interactionDisabled)
          setBoardTop((previous) => previous ?? layout.y);
      }}
      style={[
        styles.playSurface,
        !interactionDisabled &&
          (!viewportHeight || boardTop === null) &&
          styles.measuring,
      ]}
      testID={testId('game', 'play', 'surface')}
    >
      <View style={styles.boardSurface}>
        <GameBoard
          board={view.board}
          maxHeight={
            interactionDisabled
              ? undefined
              : viewportHeight -
                PLAY_TOP_PADDING -
                (boardTop ?? 0) -
                BELOW_BOARD
          }
          currentTeam={selectionDisabled ? null : currentTeam}
          highlightedCells={choiceLocked ? undefined : choiceHighlightedCells}
          rotation={rotation}
          layoutMap={boardLayoutMap}
          onCellPress={handleCellPress}
          selectedCard={selectionDisabled || dragMode ? null : selectedCard}
          sequences={view.sequences}
        />
        {layer}
      </View>
      {!pendingChoice || message || interactionDisabled ? (
        <View
          accessibilityLiveRegion="polite"
          style={styles.guide}
          testID={testId('game', 'controls')}
        >
          <Text
            accessibilityLabel={
              !message && dragEnabled && selectedCard
                ? `Drag the ${describeCard(selectedCard)} onto the board`
                : undefined
            }
            accessibilityRole={message ? 'alert' : undefined}
            maxFontSizeMultiplier={1.6}
            style={
              message
                ? [
                    styles.message,
                    failed
                      ? {
                          backgroundColor: colors.danger,
                          color: colors.dangerText,
                        }
                      : { color: colors.gold },
                  ]
                : [styles.guidance, { color: colors.gold }]
            }
            testID={testId('game', 'controls', 'message')}
          >
            {message ?? guidance}
          </Text>
        </View>
      ) : null}
      {pendingChoice && !choiceLocked ? (
        <SequenceChoiceSheet
          board={view.board}
          chooserName={
            view.players.find((player) => player.seat === pendingChoice.seat)
              ?.name
          }
          disabled={interactionDisabled}
          errorMessage={choiceError}
          isSubmitting={chooseSequenceCells.isPending}
          mySeat={view.mySeat}
          onChoose={handleChooseSequence}
          onHighlightedCellsChange={setChoiceHighlightedCells}
          pendingChoice={pendingChoice}
          version={view.version}
        />
      ) : null}

      <CardHand
        board={view.board}
        disabled={selectionDisabled}
        dragGesture={handGesture}
        hand={view.hand}
        mode={view.mode}
        onSelectionChange={(card, index) => {
          setLifecycleError(null);
          moveSubmit.clearFeedback();
          deadCardControls.clearFeedback();
          setSelectedCard(card);
          setSelectedIndex(index);
        }}
        onTurnInDeadCard={(card) => {
          setLifecycleError(null);
          moveSubmit.clearFeedback();
          void deadCardControls.turnInDeadCard(card);
        }}
        selectedIndex={selectionDisabled ? null : selectedIndex}
      />
    </View>
  );

  return (
    <View
      style={[styles.activeStack, !interactionDisabled && styles.compactStack]}
      testID={testId('game', 'active')}
    >
      <PlayerRail
        currentSeat={view.currentSeat}
        lastPlayedCards={view.lastPlayedCards}
        mySeat={view.mySeat}
        local={view.local}
        players={view.players}
        status={view.status}
      />

      {dragMode ? (
        <DragLayer
          card={dragEnabled ? selectedCard : null}
          enabled={dragEnabled}
          layoutMap={boardLayoutMap}
          onDrop={handleDragDrop}
        >
          {renderSurface}
        </DragLayer>
      ) : (
        renderSurface()
      )}

      <ActiveGameControls
        rotateButton={rotateButton}
        gameId={gameId}
        isPending={lifecyclePending || interactionDisabled}
        local={view.local}
        onConcede={handleConcede}
        onSaveAndExit={handleSaveAndExit}
        players={view.players}
        version={view.version}
      />
    </View>
  );
}

function SavedGameView({ view }: { view: GameViewState }) {
  const { colors } = useTheme();
  const expiry = formatExpiry(view.expiresAt);

  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.saved,
        { backgroundColor: colors.savedBg, borderColor: colors.savedFg },
      ]}
      testID={testId('game', 'saved')}
    >
      <Text style={[styles.savedEyebrow, { color: colors.savedFg }]}>
        Ready to resume
      </Text>
      <Text style={[styles.savedTitle, { color: colors.savedFg }]}>
        Game saved
      </Text>
      <Text style={[styles.savedBody, { color: colors.savedFg }]}>
        Return with the same players and the game will resume from round{' '}
        {view.round}.
      </Text>
      {expiry ? (
        <Text style={[styles.savedMeta, { color: colors.savedFg }]}>
          {expiry}
        </Text>
      ) : null}
      <Text style={[styles.savedMeta, { color: colors.savedFg }]}>
        Version {view.version}
      </Text>
    </View>
  );
}

function GameStateView({
  gameId,
  isMutating,
  mutationError,
  onClearError,
  onJoinTeam,
  onKick,
  onRandomize,
  onStart,
  viewportHeight,
  view,
}: {
  gameId: string;
  isMutating: boolean;
  mutationError: string | null;
  onClearError: () => void;
  onJoinTeam: (team: 1 | 2 | 3) => void;
  onKick: (seat: number) => void;
  onRandomize: () => void;
  onStart: () => void;
  viewportHeight: number;
  view: GameViewState;
}) {
  const { colors } = useTheme();
  const trpc = useTRPC();
  const router = useRouter();
  const home = useContext(HomeRoute);
  const [rematchError, setRematchError] = useState<string | null>(null);
  // Round and seat name each turn. On a shared device only the creator's opening
  // turn starts uncovered. Returning to a game cannot tell who holds the device.
  const turn = `${view.round}:${view.currentSeat}`;
  const [revealedTurn, setRevealedTurn] = useState(() =>
    view.players.some((player) => player.seat === 0 && player.isCreator)
      ? OPENING_TURN
      : null,
  );
  const rematch = useMutation(trpc.game.rematch.mutationOptions());
  const localWithHands = view.local && view.localHands !== undefined;
  const handoffVisible = localWithHands && turn !== revealedTurn;
  const activeSeat = localWithHands ? view.currentSeat : view.mySeat;
  const activeHand = visibleHandForSeat({
    fallbackHand: view.hand,
    local: localWithHands,
    localHands: view.localHands,
    seat: activeSeat,
    veiled: handoffVisible,
  });
  const activePlayerName =
    view.players.find((player) => player.seat === activeSeat)?.name ??
    `Seat ${activeSeat + 1}`;
  const currentPlayerName =
    view.players.find((player) => player.seat === view.currentSeat)?.name ??
    `Seat ${view.currentSeat + 1}`;
  // Two crossing runs can require separate decisions on the same turn.
  const choiceRun =
    view.status === 'active' &&
    !handoffVisible &&
    view.pendingChoice?.seat === activeSeat
      ? view.pendingChoice.cells.join('|')
      : null;
  const turnMessage =
    view.status !== 'active'
      ? null
      : handoffVisible
        ? `Pass to ${currentPlayerName}`
        : choiceRun
          ? 'Choose a line of five'
          : view.currentSeat === activeSeat
            ? 'Your turn'
            : `${currentPlayerName}'s turn`;
  // React Native live regions are Android-only. Announce turns to VoiceOver.
  useEffect(() => {
    if (turnMessage) AccessibilityInfo.announceForAccessibility(turnMessage);
  }, [turnMessage, view.currentSeat, choiceRun]);
  const visibleActiveView: GameViewState = {
    ...view,
    hand: [...activeHand],
    mySeat: activeSeat,
  };
  const handleRematch = async () => {
    setRematchError(null);
    try {
      const result = await rematch.mutateAsync({ gameId });
      router.replace(`/game/${result.gameId}` as Href);
    } catch (error) {
      setRematchError(rematchMutationMessage(error));
    }
  };

  if (view.status === 'lobby') {
    if (!isLobbyPlayerCount(view.playerCount)) {
      return <Placeholder title="Unsupported lobby size" view={view} />;
    }

    return (
      <View style={styles.stack}>
        <LobbyTeams
          inviteCode={view.inviteCode}
          isMutating={isMutating}
          mode={view.mode}
          mySeat={view.mySeat}
          onJoinTeam={(team) => {
            onClearError();
            onJoinTeam(team);
          }}
          onKick={(seat) => {
            onClearError();
            onKick(seat);
          }}
          onRandomize={() => {
            onClearError();
            onRandomize();
          }}
          onStart={() => {
            onClearError();
            onStart();
          }}
          playerCount={view.playerCount}
          players={view.players}
          timerSeconds={view.timerSeconds}
        />
        {mutationError ? (
          <Text
            accessibilityRole="alert"
            style={[styles.error, { color: colors.danger }]}
            testID={testId('lobby', 'error')}
          >
            {mutationError}
          </Text>
        ) : null}
      </View>
    );
  }

  if (view.status === 'active' || view.status === 'frozen') {
    if (handoffVisible) {
      return (
        <HandoffScreen
          key={turn}
          lastMoveLabel={view.lastMove?.label}
          onReveal={() => setRevealedTurn(turn)}
          playerName={activePlayerName}
        />
      );
    }

    return (
      <ActiveGameView
        gameId={gameId}
        interactionDisabled={view.status === 'frozen'}
        viewportHeight={viewportHeight}
        view={visibleActiveView}
      />
    );
  }
  if (view.status === 'finished') {
    return (
      <GameOver
        concededTeam={view.concededTeam}
        endReason={view.endReason}
        errorMessage={rematchError}
        isRematching={rematch.isPending}
        sharedDevice={view.local}
        mySeat={view.mySeat}
        myTeam={teamForSeat(view)}
        exitLabel={home === '/login' ? 'Back to login' : 'Dashboard'}
        onExit={() => router.replace(home)}
        onRematch={handleRematch}
        players={view.players}
        sequences={view.sequences}
        winnerTeam={view.winnerTeam}
      />
    );
  }
  return <SavedGameView view={view} />;
}

function gameTitle(status?: GameViewState['status']) {
  switch (status) {
    case 'lobby':
      return 'Lobby';
    case 'finished':
      return 'Result';
    case 'saved':
      return 'Saved game';
    default:
      return 'Fiveweave';
  }
}

export default function GameRouteScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const gameId = firstParam(params.id);
  const trpc = useTRPC();
  const { colors } = useTheme();
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [streamNotification, setStreamNotification] =
    useState<StreamEventNotification | null>(null);
  const lastNotifiedSeqRef = useRef<number | null>(null);
  const stream = useGameStream(gameId);
  const home = useContext(HomeRoute);
  const router = useRouter();
  const [viewportHeight, setViewportHeight] = useState(0);
  const { fontScale } = useWindowDimensions();
  const playing = stream.view?.status === 'active';
  // The felt table covers play and pauses. The lobby, saved and finished
  // screens keep the app's own surface.
  const table =
    stream.view && (playing || stream.view.status === 'frozen')
      ? stream.view
      : null;

  const mutationOptions = {
    onError(error: unknown) {
      setMutationError(mutationMessage(error));
    },
  };
  const setTeam = useMutation(
    trpc.game.setTeam.mutationOptions(mutationOptions),
  );
  const kick = useMutation(trpc.game.kick.mutationOptions(mutationOptions));
  const randomizeTeams = useMutation(
    trpc.game.randomizeTeams.mutationOptions(mutationOptions),
  );
  const start = useMutation(trpc.game.start.mutationOptions(mutationOptions));
  const isMutating =
    setTeam.isPending ||
    kick.isPending ||
    randomizeTeams.isPending ||
    start.isPending;

  useEffect(() => {
    if (!stream.view) {
      setStreamNotification(null);
      lastNotifiedSeqRef.current = null;
      return;
    }

    if (lastNotifiedSeqRef.current === null) {
      lastNotifiedSeqRef.current = stream.view.lastSeq;
      return;
    }

    const notifications = collectTurnNotifications({
      lastSeenSeq: lastNotifiedSeqRef.current,
      view: stream.view,
    });
    lastNotifiedSeqRef.current = stream.view.lastSeq;

    for (const notification of notifications) {
      triggerNotificationFeedback(notification.feedback);
    }
    // The draw and turn advance can arrive separately from the lock.
    const view = stream.view;
    setStreamNotification((previous) => {
      const lock = view.recentEvents.find(
        (event) =>
          event.type === 'SequenceCompleted' && event.version === view.version,
      );
      if (lock) {
        if (previous?.eventSeq === lock.seq) return previous;
        const message = notifications.find(
          (item) => item.eventSeq === lock.seq,
        );
        if (message) return message;
      }
      // VoiceOver already announces the turn and the rail shows it.
      // Only the version check above can show a lock. A batch can span moves.
      return (
        notifications
          .filter(
            (item) =>
              item.eventType !== 'TurnAdvanced' &&
              item.eventType !== 'SequenceCompleted',
          )
          .at(-1) ?? null
      );
    });
  }, [stream.view]);

  // A lock can last through the next turn. Use the space in the header
  // instead of pushing the hand below the viewport for that whole turn.
  // Above the standard iOS sizes, let the message scroll with the game
  // so wrapped lines never consume the fixed header.
  const headerNotice =
    playing &&
    fontScale <= 1.4 &&
    streamNotification?.eventType === 'SequenceCompleted' ? (
      <Text
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
        adjustsFontSizeToFit
        maxFontSizeMultiplier={1.2}
        minimumFontScale={0.7}
        numberOfLines={1}
        style={[
          styles.streamNotificationText,
          styles.headerNotice,
          { color: colors.textOnDark },
        ]}
        testID={testId('game', 'notification')}
      >
        {streamNotification.feedback.message}
      </Text>
    ) : undefined;

  if (
    stream.accessError ||
    (stream.view?.status === 'lobby' &&
      !stream.view.players.some(
        (player) => player.seat === stream.view?.mySeat,
      ))
  ) {
    return (
      <Screen
        scroll
        header={
          <PageHeader
            title="Game unavailable"
            testID={testId('game', 'header')}
          />
        }
      >
        <Text
          accessibilityRole="alert"
          style={[styles.error, { color: colors.danger }]}
        >
          {stream.accessError === 'NOT_FOUND'
            ? 'This game is no longer available.'
            : stream.view?.status === 'lobby'
              ? 'The host removed your seat. Open the invite to join again.'
              : 'You no longer have access to this game.'}
        </Text>
        <Button onPress={() => router.replace(home)}>Home</Button>
      </Screen>
    );
  }

  return (
    <Screen
      contentStyle={table && styles.playContent}
      felt={table !== null}
      onScrollLayout={({ nativeEvent: { layout } }) =>
        setViewportHeight(layout.height)
      }
      header={
        table ? (
          <GameHeader
            notice={headerNotice}
            players={table.players}
            round={table.round}
            sequences={table.sequences}
            status={table.status}
            timerSeconds={table.timerSeconds}
            turnDeadlineAt={table.turnDeadlineAt}
            turnRemainingMs={table.turnRemainingMs}
          />
        ) : (
          <PageHeader
            title={gameTitle(stream.view?.status)}
            testID={testId('game', 'header')}
          />
        )
      }
      scroll
      testID={testId('game', 'screen')}
    >
      <View style={styles.stack}>
        <ConnectionBanner
          connectionState={stream.connectionState}
          disconnectedPlayerName={
            stream.view?.status === 'frozen'
              ? disconnectedPlayerName(stream.view)
              : null
          }
          expiresAt={
            stream.view?.status === 'frozen' ? stream.view.expiresAt : null
          }
          paused={stream.view?.status === 'frozen'}
        />
        {/* The result replaces the final move notice, including for VoiceOver. */}
        {streamNotification &&
        !headerNotice &&
        stream.view?.status !== 'finished' ? (
          <View
            accessibilityLiveRegion="polite"
            style={[
              styles.streamNotification,
              {
                backgroundColor: colors.surfaceRaised,
                borderColor: colors.borderStrong,
              },
            ]}
            testID={testId('game', 'notification')}
          >
            <Text
              accessibilityRole="alert"
              style={[styles.streamNotificationText, { color: colors.text }]}
            >
              {streamNotification.feedback.message}
            </Text>
          </View>
        ) : null}
        {gameId.length === 0 ? (
          <Text
            accessibilityRole="alert"
            style={[styles.error, { color: colors.danger }]}
            testID={testId('game', 'error', 'missingId')}
          >
            Missing game id.
          </Text>
        ) : stream.view ? (
          <GameStateView
            gameId={gameId}
            isMutating={isMutating}
            mutationError={mutationError}
            onClearError={() => setMutationError(null)}
            onJoinTeam={(team) =>
              setTeam.mutate({ gameId, targetSeat: stream.view!.mySeat, team })
            }
            onKick={(targetSeat) => kick.mutate({ gameId, targetSeat })}
            onRandomize={() => randomizeTeams.mutate({ gameId })}
            onStart={() => start.mutate({ gameId })}
            viewportHeight={viewportHeight}
            view={stream.view}
          />
        ) : stream.connectionState === 'error' ? (
          <Text
            accessibilityRole="alert"
            style={[styles.error, { color: colors.danger }]}
            testID={testId('game', 'error')}
          >
            Could not load this game.
          </Text>
        ) : (
          <Text
            style={[styles.loading, { color: colors.textMuted }]}
            testID={testId('game', 'loading')}
          >
            Loading game...
          </Text>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  playContent: {
    paddingBottom: 0,
    paddingHorizontal: 12,
    paddingTop: PLAY_TOP_PADDING,
  },
  compactStack: {
    gap: STACK_GAP,
  },
  measuring: {
    opacity: 0,
  },
  activeStack: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    position: 'relative',
  },
  streamNotification: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  headerNotice: {
    flexShrink: 1,
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center',
  },
  streamNotificationText: {
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 18,
  },
  playSurface: {
    alignItems: 'center',
    display: 'flex',
    paddingBottom: HAND_HEIGHT,
    position: 'relative',
  },
  boardSurface: {
    position: 'relative',
  },
  guide: {
    alignItems: 'center',
    alignSelf: 'stretch',
    justifyContent: 'center',
    minHeight: GUIDE_HEIGHT,
  },
  guidance: {
    fontFamily: nativeDisplayFont,
    fontSize: 18,
    fontStyle: 'italic',
    lineHeight: 22,
    textAlign: 'center',
  },
  message: {
    borderRadius: 6,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 16,
    overflow: 'hidden',
    paddingHorizontal: 10,
    textAlign: 'center',
  },
  error: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 20,
  },
  loading: {
    fontSize: 16,
    lineHeight: 22,
  },
  placeholder: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  placeholderTitle: {
    fontSize: 20,
    fontWeight: '800',
    lineHeight: 26,
  },
  placeholderBody: {
    fontSize: 15,
    lineHeight: 21,
  },
  placeholderMeta: {
    fontSize: 13,
    lineHeight: 18,
  },
  saved: {
    borderRadius: 8,
    borderWidth: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  savedBody: {
    fontSize: 14,
    lineHeight: 20,
  },
  savedEyebrow: {
    fontSize: 13,
    fontWeight: '800',
    lineHeight: 18,
    textTransform: 'uppercase',
  },
  savedMeta: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  savedTitle: {
    fontSize: 20,
    fontWeight: '900',
    lineHeight: 26,
  },
});
