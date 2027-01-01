import {
  applyGameEvent,
  getGameFixture,
  stateFromSnapshot,
  type GameViewState,
} from '@sequence/client-state';
import type { Card, Move } from '@sequence/game-logic';
import { boardCellsFor } from '@sequence/game-logic';
import { useMutation } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  userEvent,
  waitFor,
  within,
} from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { AccessibilityInfo, Dimensions } from 'react-native';

import { HomeRoute } from '../auth/home-route.ts';
import type { GameStreamConnectionState } from '../realtime/use-game-stream.ts';
import { useGameStream } from '../realtime/use-game-stream.ts';
import type { UseDragChipOptions } from './drag/use-drag-chip.ts';
import type { UseMoveSubmitResult } from './use-move-submit.ts';
import { useMoveSubmit } from './use-move-submit.ts';

type MutationOptions = {
  onError?: (error: unknown) => void;
};

var mockGameId = 'game-1';
var mockAccessError: ReturnType<typeof useGameStream>['accessError'] = null;
var mockStreamView: GameViewState | null = null;
var mockConnectionState: GameStreamConnectionState = 'live';
var mockSubmitMove = jest.fn((_move: Move) => false);
var mockMutate = jest.fn();
var mockMutateAsync = jest.fn();
var mockRouterReplace = jest.fn();

jest.mock('@tanstack/react-query', () => ({
  useMutation: jest.fn((options: MutationOptions) => ({
    isPending: false,
    mutate: mockMutate,
    mutateAsync: (...args: unknown[]) => mockMutateAsync(...args),
    options,
  })),
}));

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ id: mockGameId }),
  useRouter: () => ({ replace: mockRouterReplace }),
}));

jest.mock('expo-haptics', () => ({
  ImpactFeedbackStyle: {
    Light: 'light',
  },
  NotificationFeedbackType: {
    Error: 'error',
    Success: 'success',
    Warning: 'warning',
  },
  impactAsync: jest.fn(async () => undefined),
  notificationAsync: jest.fn(async () => undefined),
}));

jest.mock('../api/client.ts', () => ({
  useTRPC: jest.fn(() => ({
    game: {
      chooseSequenceCells: {
        mutationOptions: (options: MutationOptions) => options,
      },
      concede: {
        mutationOptions: (options: MutationOptions) => options,
      },
      kick: { mutationOptions: (options: MutationOptions) => options },
      randomizeTeams: {
        mutationOptions: (options: MutationOptions) => options,
      },
      rematch: {
        mutationOptions: (options: MutationOptions) => options,
      },
      saveAndExit: {
        mutationOptions: (options: MutationOptions) => options,
      },
      setTeam: { mutationOptions: (options: MutationOptions) => options },
      start: { mutationOptions: (options: MutationOptions) => options },
      turnInDeadCard: {
        mutationOptions: (options: MutationOptions) => options,
      },
    },
  })),
}));

jest.mock('./cards/CardFace.tsx', () => {
  const { Text } = require('react-native') as typeof import('react-native');

  return {
    CardFace: ({
      card,
      testID,
    }: {
      card: { rank: string; suit: string };
      testID?: string;
    }) => <Text testID={testID}>{`${card.rank}${card.suit}`}</Text>,
  };
});

jest.mock('../realtime/use-game-stream.ts', () => ({
  useGameStream: jest.fn(() => ({
    connectionState: mockConnectionState,
    lastEventId: null,
    resubscribe: jest.fn(),
    accessError: mockAccessError,
    view: mockStreamView,
  })),
}));

jest.mock('./use-move-submit.ts', () => ({
  useMoveSubmit: jest.fn(() => ({
    canSubmit: true,
    clearFeedback: jest.fn(),
    feedback: null,
    pendingMove: null,
    selectedCardDisabled: false,
    submitMove: (move: Move) => mockSubmitMove(move),
    submitting: false,
  })),
}));

jest.mock('./drag/use-drag-chip.ts', () => ({
  useDragChip: ({ onDrop }: UseDragChipOptions) => ({
    gesture: { onDrop },
    handGesture: { onDrop },
    hoveredPosition: null,
  }),
}));

jest.mock('react-native-gesture-handler', () => {
  const { View } = require('react-native') as typeof import('react-native');
  return {
    Gesture: { Pan: () => ({ enabled: () => ({}) }) },
    GestureDetector: ({
      children,
      gesture,
    }: {
      children: import('react').ReactNode;
      gesture: Pick<UseDragChipOptions, 'onDrop'>;
    }) => <View {...gesture}>{children}</View>,
  };
});

jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native') as typeof import('react-native');

  return {
    __esModule: true,
    default: {
      View,
    },
    FadeIn: { duration: () => ({ delay: () => undefined }) },
    useAnimatedStyle: (factory: () => unknown) => factory(),
    useSharedValue: (value: unknown) => ({ value }),
    withTiming: (value: unknown) => value,
  };
});

import GameRouteScreen from '../app/game/[id].tsx';

function defaultMoveSubmitResult(): UseMoveSubmitResult {
  return {
    canSubmit: true,
    clearFeedback: jest.fn(),
    feedback: null,
    pendingMove: null,
    selectedCardDisabled: false,
    submitMove: (...args: [Move]) =>
      mockSubmitMove(...args) as unknown as Promise<boolean>,
    submitting: false,
  };
}

function fixtureView(id: string, overrides: Partial<GameViewState> = {}) {
  const fixture = getGameFixture(id);
  if (!fixture) {
    throw new Error(`missing fixture ${id}`);
  }
  return {
    ...stateFromSnapshot(fixture.snapshot),
    gameId: mockGameId,
    lastSeq: 4,
    version: 12,
    ...overrides,
  };
}

function localTurnView(
  currentSeat: number,
  overrides: Partial<GameViewState> = {},
) {
  const outgoingHand = [
    { rank: '5', suit: 'C' },
    { rank: 'T', suit: 'H' },
  ] as const satisfies readonly Card[];
  const incomingHand = [
    { rank: 'A', suit: 'H' },
    { rank: 'K', suit: 'D' },
  ] as const satisfies readonly Card[];

  return fixtureView('active-your-turn', {
    currentSeat,
    hand: [...outgoingHand],
    local: true,
    localHands: [[...outgoingHand], [...incomingHand]],
    mySeat: 0,
    players: [
      {
        connected: true,
        isCreator: true,
        isGuest: false,
        name: 'You',
        seat: 0,
        team: 1,
      },
      {
        connected: true,
        isCreator: false,
        isGuest: true,
        name: 'Riya',
        seat: 1,
        team: 2,
      },
    ],
    playerCount: 2,
    round: 1,
    teams: [1, 2],
    ...overrides,
  });
}

beforeEach(() => {
  mockGameId = 'game-1';
  mockStreamView = null;
  mockAccessError = null;
  mockConnectionState = 'live';
  mockSubmitMove = jest.fn((_move: Move) => false);
  mockMutate = jest.fn();
  mockMutateAsync = jest.fn();
  mockRouterReplace = jest.fn();
  jest.mocked(useMutation).mockClear();
  jest.mocked(useGameStream).mockClear();
  jest
    .mocked(useMoveSubmit)
    .mockImplementation(() => defaultMoveSubmitResult());
  jest.mocked(Haptics.notificationAsync).mockClear();
});

afterEach(() => {
  cleanup();
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('GameRouteScreen active turn flow', () => {
  it('shows pending feedback and blocks new selection while a move is submitting', async () => {
    const user = userEvent.setup();
    mockStreamView = fixtureView('active-your-turn');
    jest.mocked(useMoveSubmit).mockReturnValue({
      ...defaultMoveSubmitResult(),
      canSubmit: false,
      pendingMove: {
        move: {
          card: { rank: '5', suit: 'C' },
          position: '15C',
          type: 'place',
        },
        submittedAtMs: 1_000,
        submittedSeq: 4,
        submittedVersion: 12,
      },
      selectedCardDisabled: true,
      submitting: true,
    });

    const { getByTestId, getByText } = await render(<GameRouteScreen />);

    expect(getByText('Playing your move')).toBeTruthy();
    expect(getByTestId('hand.card.5C').props.accessibilityState).toMatchObject({
      disabled: true,
    });

    await user.press(getByTestId('hand.card.5C'));
    expect(mockSubmitMove).not.toHaveBeenCalled();
  });

  it('assembles the active game surface and submits a selected legal target on my turn', async () => {
    const user = userEvent.setup();
    mockStreamView = fixtureView('active-your-turn');
    const [firstFiveClubsTarget] = boardCellsFor('5', 'C');
    if (!firstFiveClubsTarget) {
      throw new Error('5C fixture target is missing');
    }

    const { getByTestId } = await render(<GameRouteScreen />);

    expect(getByTestId('board.grid')).toBeTruthy();
    const controls = within(getByTestId('game.lifecycle'));
    expect(controls.getByTestId('board.rotate')).toHaveAccessibleName(
      'Rotate board to 90 degrees',
    );
    expect(getByTestId('game.rail')).toBeTruthy();
    expect(getByTestId('game.timer')).toBeTruthy();
    expect(getByTestId('hand.dock')).toBeTruthy();
    expect(getByTestId('game.player.0.turn')).toHaveTextContent('Your turn');
    expect(getByTestId('game.controls')).toBeTruthy();
    expect(getByTestId('game.controls.message')).toBeTruthy();

    expect(getByTestId('game.controls.message')).toHaveTextContent(
      'Choose a card',
    );
    await user.press(getByTestId('hand.card.5C'));

    expect(
      getByTestId(`board.cell.${firstFiveClubsTarget}.spotlight.target`),
    ).toBeTruthy();
    expect(getByTestId('game.controls.message')).toHaveTextContent(
      'Choose a gold space',
    );

    await user.press(getByTestId(`board.cell.${firstFiveClubsTarget}`));

    const expectedMove = {
      card: { rank: '5', suit: 'C' },
      position: firstFiveClubsTarget,
      type: 'place',
    } satisfies Move;
    expect(mockSubmitMove).toHaveBeenCalledWith(expectedMove);
    expect(useGameStream).toHaveBeenCalledWith(mockGameId);
    expect(useMoveSubmit).toHaveBeenLastCalledWith({
      gameId: mockGameId,
      view: expect.objectContaining({ version: 12 }),
    });
  });

  it('saves the active game with the current version and navigates home', async () => {
    const user = userEvent.setup();
    const activeView = fixtureView('active-your-turn');
    mockStreamView = {
      ...activeView,
      players: activeView.players.map((player) => ({
        ...player,
        isGuest: false,
      })),
    };
    mockMutateAsync.mockResolvedValue({ status: 'saved' });

    const { getByTestId } = await render(<GameRouteScreen />);

    await user.press(getByTestId('game.lifecycle.save'));
    await user.press(getByTestId('game.lifecycle.save.confirm'));

    expect(mockMutateAsync).toHaveBeenCalledWith({
      gameId: mockGameId,
      version: 12,
    });
    await waitFor(() => {
      expect(mockRouterReplace).toHaveBeenCalledWith('/');
    });
  });

  it('shows active-game copy when save and exit hits a version conflict', async () => {
    const user = userEvent.setup();
    const activeView = fixtureView('active-your-turn');
    mockStreamView = {
      ...activeView,
      players: activeView.players.map((player) => ({
        ...player,
        isGuest: false,
      })),
    };
    mockMutateAsync.mockRejectedValue({ data: { code: 'CONFLICT' } });

    const { getByTestId, getByText } = await render(<GameRouteScreen />);

    await user.press(getByTestId('game.lifecycle.save'));
    await user.press(getByTestId('game.lifecycle.save.confirm'));

    await waitFor(() => {
      expect(
        getByText('Game changed. Live updates will refresh it.'),
      ).toBeTruthy();
    });
    expect(mockRouterReplace).not.toHaveBeenCalled();
  });

  it('concedes the active game with the current version without leaving the route', async () => {
    const user = userEvent.setup();
    mockStreamView = fixtureView('active-your-turn');
    mockMutateAsync.mockResolvedValue({ status: 'finished' });

    const { getByTestId } = await render(<GameRouteScreen />);

    await user.press(getByTestId('game.lifecycle.concede'));
    await user.press(getByTestId('game.lifecycle.concede.confirm'));

    expect(mockMutateAsync).toHaveBeenCalledWith({
      gameId: mockGameId,
      version: 12,
    });
    expect(mockRouterReplace).not.toHaveBeenCalled();
  });

  it('keeps the board visible but disables move submission on an opponent turn', async () => {
    const user = userEvent.setup();
    mockStreamView = fixtureView('active-not-your-turn');
    const [firstFiveClubsTarget] = boardCellsFor('5', 'C');
    if (!firstFiveClubsTarget) {
      throw new Error('5C fixture target is missing');
    }

    const { getByTestId, queryByTestId } = await render(<GameRouteScreen />);

    expect(getByTestId('board.grid')).toBeTruthy();
    expect(getByTestId('hand.card.5C').props.accessibilityState).toMatchObject({
      disabled: true,
    });

    await user.press(getByTestId('hand.card.5C'));
    expect(
      queryByTestId(`board.cell.${firstFiveClubsTarget}.spotlight.target`),
    ).toBeNull();

    await user.press(getByTestId(`board.cell.${firstFiveClubsTarget}`));
    expect(mockSubmitMove).not.toHaveBeenCalled();
  });

  it('fits a measured viewport once and keeps the board size when controls expand', async () => {
    mockStreamView = fixtureView('active-your-turn');
    const { getByTestId } = await render(<GameRouteScreen />);
    expect(getByTestId('game.header')).toHaveStyle({ height: 45 });
    expect(getByTestId('board.grid')).not.toBeVisible();
    await fireEvent(getByTestId('game.screen.scroll'), 'layout', {
      nativeEvent: { layout: { height: 718 } },
    });
    const layoutSurface = (y: number) =>
      fireEvent(getByTestId('game.play.surface'), 'layout', {
        nativeEvent: { layout: { y } },
      });
    await layoutSurface(60);
    expect(getByTestId('board.grid')).toBeVisible();
    expect(getByTestId('board.grid')).toHaveStyle({ height: 416, width: 306 });
    await layoutSurface(118);
    expect(getByTestId('board.grid')).toHaveStyle({ height: 416, width: 306 });
  });

  it('announces my turn without duplicating the visible player badge', async () => {
    mockStreamView = fixtureView('active-not-your-turn', {
      currentSeat: 1,
      lastSeq: 4,
      recentEvents: [],
    });

    const { getByText, queryByText, rerender } = await render(
      <GameRouteScreen />,
    );

    expect(queryByText('Your turn.')).toBeNull();
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();

    mockStreamView = fixtureView('active-your-turn', {
      currentSeat: 0,
      lastSeq: 5,
      recentEvents: [
        {
          payload: { round: 2, seat: 0 },
          seq: 5,
          type: 'TurnAdvanced',
          version: 13,
        },
      ],
      version: 13,
    });
    jest.mocked(AccessibilityInfo.announceForAccessibility).mockClear();
    await rerender(<GameRouteScreen />);

    await waitFor(() => {
      expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith(
        'Your turn',
      );
    });
    expect(getByText('Your turn')).toBeTruthy();
    expect(queryByText('Your turn.')).toBeNull();
    expect(Haptics.notificationAsync).toHaveBeenCalledWith('success');
  });

  it.each([
    [1, 'game.header'],
    [2.64, 'game.screen.scroll'],
  ] as const)(
    'keeps one lock notice through the next turn at font scale %s',
    async (fontScale, container) => {
      jest.spyOn(Dimensions, 'get').mockReturnValue({
        width: 390,
        height: 844,
        scale: 3,
        fontScale,
      });
      mockStreamView = fixtureView('active-not-your-turn', { mySeat: 0 });
      const { getByTestId, queryByText, rerender } = await render(
        <GameRouteScreen />,
      );
      const lock = {
        type: 'SequenceCompleted',
        seq: 5,
        version: 13,
        payload: { team: 2 },
      };
      mockStreamView = {
        ...mockStreamView,
        version: 13,
        lastSeq: 5,
        recentEvents: [lock],
      };
      await rerender(<GameRouteScreen />);
      const turn = {
        type: 'TurnAdvanced',
        seq: 6,
        version: 13,
        payload: { seat: 0 },
      };
      mockStreamView = {
        ...mockStreamView,
        currentSeat: 0,
        lastSeq: 6,
        recentEvents: [lock, turn],
      };
      await rerender(<GameRouteScreen />);
      // Large text needs the scroll area. Default text fits beside the title,
      // where the notice cannot push the hand down for the next turn.
      expect(
        within(getByTestId(container)).getByText('Opponent locked a line.'),
      ).toBeVisible();

      mockStreamView = {
        ...mockStreamView,
        version: 14,
        lastSeq: 7,
        recentEvents: [
          lock,
          turn,
          { type: 'ChipPlaced', seq: 7, version: 14, payload: {} },
        ],
      };
      await rerender(<GameRouteScreen />);
      expect(queryByText('Opponent locked a line.')).toBeNull();
    },
  );

  it('skips an expired lock when the next move arrives in the same render', async () => {
    mockStreamView = fixtureView('active-not-your-turn', { mySeat: 0 });
    const { queryByText, rerender } = await render(<GameRouteScreen />);

    mockStreamView = {
      ...mockStreamView,
      version: 14,
      lastSeq: 6,
      recentEvents: [
        {
          type: 'SequenceCompleted',
          seq: 5,
          version: 13,
          payload: { team: 2 },
        },
        { type: 'ChipPlaced', seq: 6, version: 14, payload: {} },
      ],
    };
    await rerender(<GameRouteScreen />);
    expect(queryByText('Opponent locked a line.')).toBeNull();
  });

  it('does not notify for already-applied events in the initial stream view', async () => {
    mockStreamView = fixtureView('active-your-turn', {
      currentSeat: 0,
      lastSeq: 5,
      recentEvents: [
        {
          payload: { round: 2, seat: 0 },
          seq: 5,
          type: 'TurnAdvanced',
          version: 13,
        },
      ],
      version: 13,
    });

    await render(<GameRouteScreen />);

    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
  });

  it('veils both local hands between pass-and-play turns until the incoming player confirms', async () => {
    const user = userEvent.setup();
    mockStreamView = localTurnView(0);

    const { getByTestId, getByText, queryByTestId, queryByText, rerender } =
      await render(<GameRouteScreen />);

    expect(getByTestId('hand.card.5C')).toBeTruthy();
    expect(queryByTestId('hand.card.AH')).toBeNull();

    mockStreamView = localTurnView(1, {
      lastMove: {
        label: 'Placed on the 5 of clubs',
        seat: 0,
      },
    });
    await rerender(<GameRouteScreen />);

    expect(getByText('Pass to Riya')).toBeTruthy();
    expect(getByText('Placed on the 5 of clubs')).toBeTruthy();
    expect(getByTestId('handoff.confirm')).toBeTruthy();
    expect(queryByTestId('hand.dock')).toBeNull();
    expect(queryByTestId('hand.card.5C')).toBeNull();
    expect(queryByTestId('hand.card.AH')).toBeNull();
    expect(queryByText('5C')).toBeNull();
    expect(queryByText('AH')).toBeNull();
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenLastCalledWith(
      'Pass to Riya',
    );

    await user.press(getByTestId('handoff.confirm'));

    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenLastCalledWith(
      'Your turn',
    );
    expect(getByTestId('game.player.1.turn')).toHaveTextContent('Current turn');
    expect(getByTestId('hand.card.AH')).toBeTruthy();
    expect(queryByTestId('hand.card.5C')).toBeNull();
  });

  it('keeps the hand covered and updates the recipient when a turn expires during handoff', async () => {
    mockStreamView = localTurnView(1, { timerSeconds: 30 });
    const { getByText, getByTestId, queryByTestId, rerender } = await render(
      <GameRouteScreen />,
    );
    expect(getByText('Pass to Riya')).toBeTruthy();

    const previousConfirm = getByTestId('handoff.confirm');
    mockStreamView = localTurnView(0, { round: 2, timerSeconds: 30 });
    await rerender(<GameRouteScreen />);
    expect(getByText('Pass to You')).toBeTruthy();
    // A press begun by the previous recipient must not carry over.
    expect(previousConfirm).not.toBeOnTheScreen();
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenLastCalledWith(
      'Pass to You',
    );
    expect(queryByTestId('hand.dock')).toBeNull();
    await userEvent.setup().press(getByTestId('handoff.confirm'));
    expect(getByTestId('hand.card.5C')).toBeTruthy();
    expect(queryByTestId('hand.card.AH')).toBeNull();
  });

  it('covers a shared rematch when the guest starts in seat zero', async () => {
    const game = localTurnView(0);
    mockStreamView = {
      ...game,
      mySeat: 0,
      players: [
        { ...game.players[0]!, name: 'Riya', isCreator: false, isGuest: true },
        { ...game.players[1]!, name: 'You', isCreator: true, isGuest: false },
      ],
    };
    const { getByTestId, getByText, queryByTestId } = await render(
      <GameRouteScreen />,
    );
    expect(getByText('Pass to Riya')).toBeTruthy();
    expect(queryByTestId('hand.dock')).toBeNull();
    await userEvent.setup().press(getByTestId('handoff.confirm'));
    expect(getByTestId('hand.card.5C')).toBeTruthy();
  });

  it('resumes a local game behind the handoff veil when another seat is active', async () => {
    const user = userEvent.setup();
    mockStreamView = localTurnView(1);

    const { getByTestId, getByText, queryByTestId, queryByText } = await render(
      <GameRouteScreen />,
    );

    expect(getByText('Pass to Riya')).toBeTruthy();
    expect(getByTestId('handoff.confirm')).toBeTruthy();
    expect(queryByTestId('hand.dock')).toBeNull();
    expect(queryByTestId('hand.card.AH')).toBeNull();
    expect(queryByText('AH')).toBeNull();

    await user.press(getByTestId('handoff.confirm'));

    expect(getByTestId('hand.card.AH')).toBeTruthy();
    expect(queryByTestId('hand.card.5C')).toBeNull();
  });

  it.each([
    { name: 'Riya', seat: 1, round: 1, card: 'AH', other: '5C' },
    { name: 'You', seat: 0, round: 2, card: '5C', other: 'AH' },
  ])(
    'keeps the hand of $name covered through a pause until it is confirmed',
    async ({ name, seat, round, card, other }) => {
      const user = userEvent.setup();
      const active = localTurnView(seat, { round });
      const frozen = { ...active, status: 'frozen' as const };
      // Returning to a paused game starts with the pause.
      mockStreamView = frozen;
      const { getByTestId, getByText, queryByTestId, rerender } = await render(
        <GameRouteScreen />,
      );
      const expectCovered = () => {
        expect(getByText(`Pass to ${name}`)).toBeTruthy();
        expect(queryByTestId('hand.dock')).toBeNull();
        expect(queryByTestId(`hand.card.${card}`)).toBeNull();
        expect(queryByTestId(`hand.card.${other}`)).toBeNull();
      };
      expectCovered();
      mockStreamView = active;
      await rerender(<GameRouteScreen />);
      expectCovered();
      mockStreamView = frozen;
      await rerender(<GameRouteScreen />);
      expectCovered();
      mockStreamView = active;
      await rerender(<GameRouteScreen />);
      expectCovered();

      await user.press(getByTestId('handoff.confirm'));
      expect(getByTestId(`hand.card.${card}`)).toBeEnabled();

      // Later pauses in this turn keep the same hand, and play resumes with it.
      mockStreamView = frozen;
      await rerender(<GameRouteScreen />);
      expect(getByTestId(`hand.card.${card}`)).toBeDisabled();
      expect(queryByTestId(`hand.card.${other}`)).toBeNull();
      mockStreamView = active;
      await rerender(<GameRouteScreen />);
      expect(getByTestId(`hand.card.${card}`)).toBeEnabled();
      expect(queryByTestId(`hand.card.${other}`)).toBeNull();
    },
  );

  it('selects drag mode and submits a cardless move when a dragged chip drops on a cell', async () => {
    const user = userEvent.setup();
    mockStreamView = fixtureView('active-your-turn', { mode: 'drag' });
    mockSubmitMove = jest.fn((_move: Move) => true);

    const { getByTestId, queryByTestId } = await render(<GameRouteScreen />);

    expect(getByTestId('drag.layer')).toBeTruthy();
    expect(
      queryByTestId('drag.ghost', { includeHiddenElements: true }),
    ).toBeNull();

    await user.press(getByTestId('hand.card.5C'));

    expect(
      getByTestId('drag.ghost', { includeHiddenElements: true }),
    ).toBeTruthy();
    expect(getByTestId('game.controls.message')).toHaveAccessibleName(
      'Drag the 5 of clubs onto the board',
    );
    expect(queryByTestId('board.cell.15C.spotlight.target')).toBeNull();

    await fireEvent(getByTestId('hand.card.5C'), 'drop', '15C');

    expect(mockSubmitMove).toHaveBeenCalledWith({
      position: '15C',
      type: 'place',
    });
  });

  it('turns in a drag-mode dead card through the versioned mutation', async () => {
    const user = userEvent.setup();
    mockStreamView = fixtureView('dead-card', { mode: 'drag' });
    mockMutateAsync.mockResolvedValue({ events: [], version: 13 });

    const { getByTestId } = await render(<GameRouteScreen />);

    expect(getByTestId('hand.card.5C.dead')).toBeTruthy();

    await user.press(getByTestId('hand.card.5C.turnIn'));

    expect(mockMutateAsync).toHaveBeenCalledWith({
      card: { rank: '5', suit: 'C' },
      gameId: mockGameId,
      version: 12,
    });
    expect(mockSubmitMove).not.toHaveBeenCalled();
  });

  it('keeps the dragged chip selected when a drag-mode drop is rejected', async () => {
    const user = userEvent.setup();
    mockStreamView = fixtureView('active-your-turn', { mode: 'drag' });
    mockSubmitMove = jest.fn((_move: Move) => false);
    jest.mocked(useMoveSubmit).mockReturnValue({
      ...defaultMoveSubmitResult(),
      feedback: {
        haptic: 'error',
        message: 'That space is already occupied.',
        tone: 'error',
      },
      submitMove: (...args: [Move]) =>
        mockSubmitMove(...args) as unknown as Promise<boolean>,
    });

    const { getByTestId, getByText, queryByTestId } = await render(
      <GameRouteScreen />,
    );

    await user.press(getByTestId('hand.card.5C'));
    await fireEvent(getByTestId('drag.layer'), 'drop', '15C');

    expect(mockSubmitMove).toHaveBeenCalledWith({
      position: '15C',
      type: 'place',
    });
    expect(
      getByTestId('drag.ghost', { includeHiddenElements: true }),
    ).toBeTruthy();
    expect(getByTestId('hand.card.5C').props.accessibilityState).toMatchObject({
      selected: true,
    });
    expect(getByText('That space is already occupied.')).toBeTruthy();
    expect(queryByTestId('board.cell.15C.chip')).toBeNull();
  });

  it('submits a pending sequence choice for my seat and highlights the selected cells', async () => {
    const user = userEvent.setup();
    mockStreamView = fixtureView('sequence-choice');

    const { getByTestId } = await render(<GameRouteScreen />);

    expect(getByTestId('sequenceChoice.sheet')).toBeTruthy();
    expect(getByTestId('hand.card.5C').props.accessibilityState).toMatchObject({
      disabled: true,
    });
    expect(getByTestId('board.cell.14C.spotlight.target')).toBeTruthy();

    await user.press(getByTestId('sequenceChoice.submit'));

    expect(mockMutate).toHaveBeenCalledWith({
      cells: ['17S', '12H', '18S', '1TD', '14C'],
      gameId: mockGameId,
      version: 12,
    });
  });

  it('announces each new line and keeps a paused choice visible but disabled', async () => {
    const announce = jest.mocked(AccessibilityInfo.announceForAccessibility);
    announce.mockClear();
    const first = fixtureView('sequence-choice');
    mockStreamView = { ...first, status: 'frozen' };
    const { getByTestId, getByRole, rerender } = await render(
      <GameRouteScreen />,
    );
    expect(getByTestId('sequenceChoice.window.0')).toBeDisabled();
    await fireEvent.press(getByTestId('sequenceChoice.submit'));
    expect(mockMutate).not.toHaveBeenCalled();
    expect(announce).not.toHaveBeenCalledWith('Choose a line of five');

    mockStreamView = first;
    await rerender(<GameRouteScreen />);
    expect(
      getByRole('header', { name: 'Choose a line of five' }),
    ).toBeOnTheScreen();
    expect(getByTestId('sequenceChoice.submit')).toBeEnabled();
    expect(announce).toHaveBeenLastCalledWith('Choose a line of five');
    announce.mockClear();
    mockStreamView = { ...first, pendingChoice: { ...first.pendingChoice! } };
    await rerender(<GameRouteScreen />);
    expect(announce).not.toHaveBeenCalled();

    // The lock can arrive before the next turn or the next crossing run.
    const locked = applyGameEvent(first, {
      seq: 5,
      type: 'SequenceCompleted',
      version: 13,
      payload: {
        team: 1,
        sequenceId: 1,
        cells: first.pendingChoice!.cells.slice(0, 5),
      },
    });
    mockStreamView = locked;
    await rerender(<GameRouteScreen />);
    expect(getByTestId('game.controls.message')).toHaveTextContent(
      'Line locked',
    );
    expect(getByTestId('hand.card.5C')).toBeDisabled();
    expect(announce).not.toHaveBeenCalled();

    mockStreamView = applyGameEvent(locked, {
      seq: 6,
      type: 'PendingChoice',
      version: 13,
      payload: {
        seat: 0,
        placed: '14C',
        cells: ['14C', '1AD', '19C', '16D', '12C', '2QH'],
      },
    });
    await rerender(<GameRouteScreen />);
    expect(getByTestId('sequenceChoice.submit')).toBeEnabled();
    expect(announce).toHaveBeenLastCalledWith('Choose a line of five');
  });

  it('preselects the only line reusing at most one locked chip', async () => {
    const cells = [
      '14S',
      '1QH',
      '15S',
      '1KH',
      '16S',
      '17D',
      '12C',
      '18D',
      '13C',
    ];
    mockStreamView = fixtureView('sequence-choice', {
      board: Object.fromEntries(
        cells.map((cell, index) => [
          cell,
          { chip: 1, lockedBy: index < 5 ? 1 : undefined },
        ]),
      ),
      sequences: [{ id: 1, team: 1, cells: cells.slice(0, 5) }],
      pendingChoice: { seat: 0, placed: '17D', cells },
    });
    const { getByTestId, queryByTestId } = await render(<GameRouteScreen />);
    expect(queryByTestId('sequenceChoice.window.1')).toBeNull();
    await fireEvent.press(getByTestId('sequenceChoice.submit'));
    expect(mockMutate).toHaveBeenCalledWith({
      cells: cells.slice(4),
      gameId: mockGameId,
      version: 12,
    });
  });

  it('shows a frozen sequence-choice banner without the sheet for another seat', async () => {
    mockStreamView = fixtureView('sequence-choice', {
      pendingChoice: {
        cells: ['23H', '29S', '24H', '2TS', '25H', '26C'],
        placed: '23H',
        seat: 1,
      },
    });

    const { getByTestId, queryByTestId } = await render(<GameRouteScreen />);

    expect(queryByTestId('sequenceChoice.sheet')).toBeNull();
    expect(getByTestId('sequenceChoice.frozen')).toHaveTextContent(
      'Waiting for Riya to choose a line.',
    );
  });

  it('keeps the lobby branch intact', async () => {
    mockStreamView = fixtureView('lobby');
    const { getByTestId, queryByTestId } = await render(<GameRouteScreen />);

    expect(getByTestId('lobby.screen')).toBeTruthy();
    expect(queryByTestId('board.grid')).toBeNull();
  });

  it('keeps frozen games visible but disables play until the stream resumes', async () => {
    const user = userEvent.setup();
    const activeView = fixtureView('active-your-turn');
    const frozenView = {
      ...activeView,
      expiresAt: '2026-07-03T13:00:00.000Z',
      players: activeView.players.map((player) =>
        player.seat === 1 ? { ...player, connected: false } : player,
      ),
      status: 'frozen' as const,
    };
    mockStreamView = frozenView;
    const [firstFiveClubsTarget] = boardCellsFor('5', 'C');
    if (!firstFiveClubsTarget) {
      throw new Error('5C fixture target is missing');
    }

    const { getByTestId, getByText, queryByTestId, rerender } = await render(
      <GameRouteScreen />,
    );

    expect(getByTestId('board.grid')).toBeTruthy();
    expect(getByText('Game paused')).toBeTruthy();
    expect(
      getByText('Riya disconnected. Waiting for everyone to return.'),
    ).toBeTruthy();
    expect(getByTestId('hand.card.5C').props.accessibilityState).toMatchObject({
      disabled: true,
    });

    await user.press(getByTestId('hand.card.5C'));
    expect(
      queryByTestId(`board.cell.${firstFiveClubsTarget}.spotlight.target`),
    ).toBeNull();
    await user.press(getByTestId(`board.cell.${firstFiveClubsTarget}`));
    expect(mockSubmitMove).not.toHaveBeenCalled();

    mockStreamView = { ...activeView, status: 'active' };
    await rerender(<GameRouteScreen />);

    expect(getByText('Your turn')).toBeTruthy();
    expect(queryByTestId('game.connection.banner')).toBeNull();

    await user.press(getByTestId('hand.card.5C'));
    expect(
      getByTestId(`board.cell.${firstFiveClubsTarget}.spotlight.target`),
    ).toBeTruthy();
  });

  it('shows a resumable saved state with expiry messaging', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-07-03T12:00:00.000Z'));
    const expiresAt = '2026-07-05T12:00:00.000Z';
    const expectedExpiry = new Intl.DateTimeFormat('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(expiresAt));
    mockStreamView = fixtureView('active-your-turn', {
      expiresAt,
      status: 'saved',
    });

    const { getByTestId, getByText, queryByTestId } = await render(
      <GameRouteScreen />,
    );

    expect(getByTestId('game.saved')).toBeTruthy();
    expect(getByText('Game saved')).toBeTruthy();
    expect(getByText('Ready to resume')).toBeTruthy();
    expect(getByText(`Expires ${expectedExpiry}`)).toBeTruthy();
    expect(queryByTestId('game.placeholder')).toBeNull();
  });

  it('renders the finished game-over screen and dashboard action', async () => {
    const user = userEvent.setup();
    mockStreamView = fixtureView('game-over');
    const { getByTestId, getByText, queryByTestId } = await render(
      <GameRouteScreen />,
    );

    expect(getByTestId('game.over')).toBeTruthy();
    expect(getByText('Blue wins')).toBeTruthy();
    expect(getByText('Your team won.')).toBeTruthy();
    expect(queryByTestId('game.placeholder')).toBeNull();

    await user.press(getByTestId('game.over.dashboard'));

    expect(mockRouterReplace).toHaveBeenCalledWith('/');
  });

  it('names the winner on a shared phone without addressing the account owner', async () => {
    const announce = jest.mocked(AccessibilityInfo.announceForAccessibility);
    mockStreamView = localTurnView(1);
    const { getByText, queryByText, queryByTestId, rerender } = await render(
      <GameRouteScreen />,
    );
    announce.mockClear();
    mockStreamView = {
      ...mockStreamView,
      status: 'finished',
      winnerTeam: 2,
      endReason: 'win',
      lastSeq: 6,
      version: 13,
      recentEvents: [
        {
          type: 'SequenceCompleted',
          seq: 5,
          version: 13,
          payload: { team: 2 },
        },
        { type: 'GameWon', seq: 6, version: 13, payload: { team: 2 } },
      ],
    };
    await rerender(<GameRouteScreen />);

    expect(getByText('Green wins')).toBeVisible();
    expect(getByText('Riya')).toBeVisible();
    expect(queryByText(/Your team/)).toBeNull();
    expect(queryByText(/^Seat 1:/)).toBeNull();
    expect(queryByTestId('game.notification')).toBeNull();
    expect(announce).toHaveBeenCalledWith('Green wins. Riya');
    mockStreamView = { ...mockStreamView };
    await rerender(<GameRouteScreen />);
    expect(announce).toHaveBeenCalledTimes(1);
  });

  it('offers guests a route back to login after a game', async () => {
    mockStreamView = fixtureView('game-over');
    const { getByRole } = await render(
      <HomeRoute value="/login">
        <GameRouteScreen />
      </HomeRoute>,
    );
    await fireEvent.press(getByRole('button', { name: 'Back to login' }));
    expect(mockRouterReplace).toHaveBeenCalledWith('/login');
  });

  it('starts a rematch from a finished game and navigates to the returned route', async () => {
    const user = userEvent.setup();
    mockStreamView = fixtureView('game-over');
    mockMutateAsync.mockResolvedValue({
      gameId: 'rematch-game-2',
      inviteCode: 'REMATCH2',
      rematchOf: mockGameId,
      status: 'lobby',
    });

    const { getByTestId } = await render(<GameRouteScreen />);

    await user.press(getByTestId('game.over.rematch'));

    expect(mockMutateAsync).toHaveBeenCalledWith({ gameId: mockGameId });
    await waitFor(() => {
      expect(mockRouterReplace).toHaveBeenCalledWith('/game/rematch-game-2');
    });
  });

  it('shows finished-game rematch copy when rematch is no longer available', async () => {
    const user = userEvent.setup();
    mockStreamView = fixtureView('game-over');
    mockMutateAsync.mockRejectedValue({ data: { code: 'CONFLICT' } });

    const { getByTestId, getByText } = await render(<GameRouteScreen />);

    await user.press(getByTestId('game.over.rematch'));

    await waitFor(() => {
      expect(
        getByText('Rematch unavailable. This game is not finished yet.'),
      ).toBeTruthy();
    });
    expect(mockRouterReplace).not.toHaveBeenCalled();
  });
});

it('offers Home instead of an expired invite when a lobby closes', async () => {
  mockStreamView = fixtureView('lobby');
  mockAccessError = 'NOT_FOUND';
  const { getByRole, queryByTestId } = await render(<GameRouteScreen />);
  expect(queryByTestId('lobby.screen')).toBeNull();
  expect(getByRole('alert')).toHaveTextContent(
    'This game is no longer available.',
  );
  expect(getByRole('button', { name: 'Home' })).toBeEnabled();
});
