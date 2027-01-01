import { getGameFixture } from '@sequence/client-state';
import type { GameSnapshotView, GameStreamItem } from '@sequence/client-state';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import GamePage from './page.tsx';

const GAME_ID = '932230d4-186c-48cb-aca3-b011593601d1';

const mocks = vi.hoisted(() => ({
  client: { game: { access: { query: vi.fn() } } },
  finishChoice: vi.fn<() => void>(),
  rejectMove: vi.fn<(error: unknown) => void>(),
  onData: vi.fn<(item: GameStreamItem) => void>(),
  subscription: {
    status: 'error',
    error: { data: { code: 'FORBIDDEN' } },
  },
}));

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: GAME_ID }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

vi.mock('next/link', () => ({
  default: ({
    children,
    href,
    className,
  }: {
    children: ReactNode;
    href: string;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

vi.mock('@trpc/tanstack-react-query', () => ({
  useSubscription: () => mocks.subscription,
}));

vi.mock('@/lib/trpc/client.ts', () => ({
  useTRPCClient: () => mocks.client,
  useTRPC: () => ({
    game: {
      onGameEvent: {
        subscriptionOptions: (
          _input: unknown,
          options: { onData: (item: GameStreamItem) => void },
        ) => {
          mocks.onData.mockImplementation(options.onData);
          return {};
        },
      },
      setTeam: { mutationOptions: vi.fn(() => ({})) },
      kick: { mutationOptions: vi.fn(() => ({})) },
      randomizeTeams: { mutationOptions: vi.fn(() => ({})) },
      start: { mutationOptions: vi.fn(() => ({})) },
      makeMove: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: () =>
            new Promise((_resolve, reject) => {
              mocks.rejectMove.mockImplementation(reject);
            }),
        }),
      },
      turnInDeadCard: { mutationOptions: vi.fn(() => ({})) },
      chooseSequenceCells: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: () =>
            new Promise<void>((resolve) => {
              mocks.finishChoice.mockImplementation(resolve);
            }),
        }),
      },
      rematch: { mutationOptions: vi.fn(() => ({})) },
      saveAndExit: { mutationOptions: vi.fn(() => ({})) },
      concede: { mutationOptions: vi.fn(() => ({})) },
    },
  }),
}));

function renderGame() {
  const client = new QueryClient();
  return render(<GamePage />, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

function receive(snapshot: GameSnapshotView) {
  act(() => mocks.onData({ kind: 'snapshot', snapshot }));
}

function openGame(snapshot: GameSnapshotView) {
  mocks.subscription.status = 'active';
  renderGame();
  receive(snapshot);
}

function fixture(id: string): GameSnapshotView {
  return getGameFixture(id)!.snapshot;
}

/** A shared game on its opening turn. The host holds 5C and Riya holds 8H. */
function sharedGame(overrides: Partial<GameSnapshotView> = {}) {
  const snapshot = fixture('active-your-turn');
  return {
    ...snapshot,
    playerCount: 2,
    players: snapshot.players.slice(0, 2),
    teams: [1, 2],
    local: true,
    localHands: [[{ rank: '5', suit: 'C' }], [{ rank: '8', suit: 'H' }]],
    round: 1,
    currentSeat: 0,
    ...overrides,
  } satisfies GameSnapshotView;
}

const cell = () => screen.getByLabelText('5C 15C');

describe('<GamePage>', () => {
  beforeEach(() => {
    mocks.subscription = {
      status: 'error',
      error: { data: { code: 'FORBIDDEN' } },
    };
  });

  it('directs a removed player home when the lobby stream ends normally', () => {
    const lobby = { ...fixture('lobby'), mySeat: 1 };
    openGame(lobby);
    expect(screen.queryByText(/host removed your seat/i)).toBeNull();
    act(() =>
      mocks.onData({
        kind: 'event',
        event: {
          seq: 1,
          type: 'PlayerKicked',
          payload: { seat: lobby.mySeat },
        },
      }),
    );
    expect(screen.getByText(/host removed your seat/i)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute(
      'href',
      '/dashboard',
    );
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it('removes stale controls when the game is deleted', () => {
    mocks.subscription.status = 'active';
    const { rerender } = renderGame();
    receive(fixture('active-not-your-turn'));
    mocks.subscription = {
      status: 'error',
      error: { data: { code: 'NOT_FOUND' } },
    };
    rerender(<GamePage />);
    expect(screen.getByText('This game is no longer available.')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute(
      'href',
      '/dashboard',
    );
    expect(
      screen.queryByRole('button', { name: /switch account|retry/i }),
    ).toBeNull();
  });

  it('hides the hand when access to an active game is revoked', async () => {
    mocks.client.game.access.query.mockRejectedValueOnce({
      data: { code: 'FORBIDDEN' },
    });
    const game = fixture('active-your-turn');
    openGame(game);
    expect(screen.getByLabelText('5 of clubs')).toBeVisible();
    mocks.subscription = {
      status: 'error',
      error: { data: { code: 'FORBIDDEN' } },
    };
    receive({ ...game, version: game.version + 1 });
    expect(screen.queryByLabelText('5 of clubs')).toBeNull();
    expect(mocks.client.game.access.query).toHaveBeenCalledWith({
      gameId: GAME_ID,
    });
    expect(await screen.findByRole('link', { name: 'Log in' })).toBeVisible();
  });

  it('shows an actionable auth error when the initial game stream is forbidden', () => {
    renderGame();

    expect(
      screen.getByRole('heading', { name: /game unavailable/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/log in with the account that created or joined/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/loading game/i)).not.toBeInTheDocument();
    expect(
      screen.queryByText(/connection interrupted/i),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /log in/i })).toHaveAttribute(
      'href',
      `/login?next=${encodeURIComponent(`/game/${GAME_ID}`)}`,
    );
  });

  it('names each player once, shows the turn in the bar and explains a pause', () => {
    const snapshot = fixture('active-not-your-turn');
    openGame(snapshot);
    for (const name of ['You', 'Riya', 'Marcus', 'Lena']) {
      expect(screen.getAllByText(name)).toHaveLength(1);
    }
    expect(
      screen.getByText('Current turn').closest('[aria-current]'),
    ).toHaveTextContent('Riya');
    expect(screen.getByRole('status')).toHaveTextContent("Riya's turn");
    expect(screen.getByText('Waiting for Riya')).toBeVisible();

    receive({ ...snapshot, currentSeat: snapshot.mySeat });
    expect(screen.getByText('Choose a card')).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent('Your turn');

    receive({
      ...snapshot,
      status: 'frozen',
      players: snapshot.players.map((player) => ({
        ...player,
        connected: player.seat < 2,
      })),
    });
    expect(screen.getByRole('status')).toHaveTextContent('Game paused');
    expect(screen.getByRole('status')).toHaveTextContent(
      'Play resumes when everyone reconnects.',
    );
    expect(screen.queryByText('Current turn')).toBeNull();
    expect(screen.queryByText(/^Waiting for/)).toBeNull();
  });

  it('cancels a drag on pause and restores the controls without a stale target', () => {
    const game = { ...fixture('active-your-turn'), mode: 'drag' } as const;
    openGame(game);
    const chip = { name: 'Drag chip to board' };
    const discard = { name: 'Discard' };
    const dataTransfer = { setData: vi.fn() };
    fireEvent.dragStart(screen.getByRole('button', chip), { dataTransfer });
    fireEvent.dragOver(cell(), { dataTransfer });
    expect(cell()).toHaveAttribute('data-highlight', 'hover-confirm');

    receive({ ...game, status: 'frozen' });
    expect(screen.getByRole('status')).toHaveTextContent('Game paused');
    expect(screen.queryByRole('button', chip)).toBeNull();
    expect(screen.queryByRole('button', discard)).toBeNull();
    expect(
      within(screen.getByLabelText('Your hand')).getAllByRole('button')[0],
    ).toHaveAttribute('draggable', 'false');
    receive(game);
    expect(screen.getByRole('button', chip)).toBeVisible();
    expect(screen.getByRole('button', discard)).toBeVisible();
    expect(cell()).not.toHaveAttribute('data-highlight', 'hover-confirm');
    fireEvent.dragOver(cell(), { dataTransfer });
    expect(cell()).not.toHaveAttribute('data-highlight', 'hover-confirm');
  });

  it('does not identify missing players from stale presence or disconnect events', () => {
    const snapshot = fixture('active-not-your-turn');
    openGame({
      ...snapshot,
      players: snapshot.players.map((player) => ({
        ...player,
        connected: player.seat !== 3,
      })),
    });
    act(() =>
      mocks.onData({
        kind: 'event',
        event: { seq: 1, type: 'PlayerDisconnected', payload: { seat: 2 } },
      }),
    );
    expect(screen.getByRole('status')).toHaveTextContent(
      'Play resumes when everyone reconnects.',
    );
    expect(screen.getByRole('status')).not.toHaveTextContent(/Marcus|Lena/);
  });

  it('keeps the next line pinned when the previous confirmation arrives late', async () => {
    const game = fixture('sequence-choice');
    openGame(game);
    for (const name of [
      /7 of spades, space /i,
      /2 of hearts, space /i,
      /8 of spades, space /i,
      /10 of diamonds, space /i,
    ]) {
      fireEvent.click(screen.getByRole('button', { name }));
    }
    const confirm = screen.getByRole('button', { name: 'Confirm' });
    expect(confirm).toBeEnabled();
    fireEvent.click(confirm);
    await waitFor(() => expect(confirm).toBeDisabled());
    act(() =>
      mocks.onData({
        kind: 'event',
        event: {
          seq: 1,
          type: 'PendingChoice',
          payload: {
            seat: 0,
            cells: ['14C', '1AD', '19C', '16D', '12C', '2QH'],
            placed: '14C',
            additionalRuns: [],
          },
        },
      }),
    );
    expect(
      screen.getByRole('button', { name: /ace of diamonds, space /i }),
    ).toBeVisible();
    await act(async () => mocks.finishChoice());
    expect(
      await screen.findByRole('button', {
        name: 'Dismiss notification: Line locked',
      }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', {
        name: /4 of clubs, space 1 of 6, placed chip/i,
      }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('covers a shared rematch when the other player goes first', () => {
    const game = sharedGame();
    // Local snapshots report the active seat as mySeat, even for a guest.
    openGame({
      ...game,
      mySeat: 0,
      players: [
        { ...game.players[0]!, name: 'Riya', isCreator: false, isGuest: true },
        { ...game.players[1]!, name: 'You', isCreator: true, isGuest: false },
      ],
    });
    expect(screen.getByText('Pass to Riya')).toBeVisible();
    expect(screen.queryByLabelText('Your hand')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show hand' }));
    expect(screen.getByLabelText('5 of clubs')).toBeVisible();
  });

  it('names the turn on a shared device and keeps the next hand hidden until revealed', () => {
    openGame(sharedGame());
    expect(screen.getByLabelText('5 of clubs')).toBeVisible();
    expect(screen.queryByText('Your turn')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Concede' }));
    expect(
      screen.getByRole('button', { name: 'Confirm concede' }),
    ).toBeVisible();

    // The veil has to be there from the first paint, so check every node that
    // was added and not only what is left once effects have run.
    const observer = new MutationObserver(() => {});
    observer.observe(document.body, { childList: true, subtree: true });
    receive(sharedGame({ currentSeat: 1 }));
    const shown = observer
      .takeRecords()
      .flatMap((record) => [...record.addedNodes])
      .filter((node) => node instanceof Element);
    observer.disconnect();
    expect(shown).not.toHaveLength(0);
    for (const node of shown) {
      expect(node.outerHTML).not.toContain('aria-label="8 of hearts"');
    }
    expect(screen.getByRole('status')).toHaveTextContent('Pass device');
    expect(screen.getByText('Pass to Riya')).toBeVisible();

    // A press started on the previous turn must not reveal the next hand.
    const firstReveal = screen.getByRole('button', { name: 'Show hand' });
    receive(sharedGame({ round: 2 }));
    expect(firstReveal).not.toBeInTheDocument();
    expect(screen.getByText('Pass to You')).toBeVisible();
    expect(screen.queryByLabelText('Your hand')).toBeNull();
    receive(sharedGame({ round: 2, currentSeat: 1 }));
    expect(screen.getByText('Pass to Riya')).toBeVisible();
    expect(screen.queryByLabelText('Your hand')).toBeNull();
    expect(screen.getByRole('button', { name: 'Rotate board' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Concede' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show hand' }));
    expect(screen.getByLabelText('Your hand')).toBeVisible();
    expect(screen.getByLabelText('8 of hearts')).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Confirm concede' }),
    ).toBeNull();
    expect(screen.getByRole('button', { name: 'Concede' })).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent("Riya's turn");
    expect(screen.queryByText('Your turn')).toBeNull();
  });

  it.each([
    { player: 'Riya', turn: { round: 1, currentSeat: 1 }, card: '8 of hearts' },
    { player: 'You', turn: { round: 2, currentSeat: 0 }, card: '5 of clubs' },
  ])(
    'covers the hand when a shared game is reopened on the turn of $player',
    ({ player, turn, card }) => {
      // A reload drops the connection, so the first snapshot can be paused.
      openGame(sharedGame({ ...turn, status: 'frozen' }));
      expect(screen.getByText(`Pass to ${player}`)).toBeVisible();
      expect(screen.queryByLabelText('Your hand')).toBeNull();
      receive(sharedGame(turn));
      expect(screen.getByText(`Pass to ${player}`)).toBeVisible();
      expect(screen.queryByLabelText('Your hand')).toBeNull();

      fireEvent.click(screen.getByRole('button', { name: 'Show hand' }));
      expect(screen.getByLabelText(card)).toBeVisible();

      // The same turn carries on after a later pause.
      receive(sharedGame({ ...turn, status: 'frozen' }));
      receive(sharedGame(turn));
      expect(screen.getByLabelText(card)).toBeVisible();
      expect(screen.getByText('Choose a card')).toBeVisible();
    },
  );

  it('shows a pending move in the bar and returns to the turn when it is rejected', async () => {
    openGame(fixture('active-your-turn'));
    fireEvent.click(screen.getByLabelText('5 of clubs'));
    expect(screen.getByText('Choose a gold space')).toBeVisible();
    fireEvent.click(screen.getByLabelText('5C 15C'));

    expect(await screen.findByText('Playing…')).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent('Playing move…');

    act(() =>
      mocks.rejectMove({ data: { ruleViolation: { code: 'chip-locked' } } }),
    );
    await waitFor(() => expect(screen.queryByText('Playing…')).toBeNull());
    expect(screen.getByRole('status')).toHaveTextContent('Your turn');
    expect(
      screen.getByText('Move blocked', { selector: 'p' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Choose a gold space')).toBeNull();
    const game = fixture('active-your-turn');
    receive({ ...game, status: 'frozen' });
    expect(
      within(screen.getByRole('banner')).getByText('Game paused'),
    ).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Play resumes when everyone reconnects.',
    );
    receive(game);
    fireEvent.click(
      screen.getByRole('button', {
        name: /Dismiss notification: Move blocked/,
      }),
    );
    expect(screen.getByText('Choose a gold space')).toBeVisible();
  });

  it('keeps the turn visible and reports a lost connection in the header', () => {
    const game = fixture('active-your-turn');
    openGame(game);
    mocks.subscription = {
      status: 'error',
      error: { data: { code: 'TIMEOUT' } },
    };
    receive({ ...game, version: game.version + 1 });
    expect(screen.getByRole('status')).toHaveTextContent('Your turn');
    expect(
      within(screen.getByRole('banner')).getByRole('alert'),
    ).toHaveTextContent('Connection interrupted');
    expect(screen.queryByText('Fiveweave')).toBeNull();
    mocks.subscription.status = 'active';
    receive({ ...game, version: game.version + 2 });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('Fiveweave')).toBeVisible();
  });

  it('switches board faces and rotates the board without changing the hand', () => {
    // Node 26 can expose an unavailable localStorage in the jsdom worker, and
    // jsdom has no modal dialogs.
    const storage = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    });
    const showModal = vi.fn(function open(this: HTMLDialogElement) {
      this.open = true;
    });
    const { prototype } = HTMLDialogElement;
    const original = Object.getOwnPropertyDescriptor(prototype, 'showModal');
    Object.defineProperty(prototype, 'showModal', {
      configurable: true,
      value: showModal,
    });
    try {
      openGame(fixture('active-your-turn'));
      expect(cell().querySelector('img')).not.toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Board settings' }));
      expect(showModal).toHaveBeenCalledOnce();
      expect(screen.getByRole('radio', { name: 'Full cards' })).toBeChecked();
      fireEvent.click(screen.getByRole('radio', { name: /large ranks/i }));
      expect(cell().querySelector('img')).toBeNull();
      expect(
        screen.getByLabelText('5 of clubs').querySelector('img'),
      ).not.toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Rotate board' }));
      expect(within(cell()).getByText(/5♣/)).toHaveStyle({
        transform: 'rotate(-90deg)',
      });

      cleanup();
      openGame(fixture('active-your-turn'));
      expect(cell().querySelector('img')).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Board settings' }));
      fireEvent.click(screen.getByRole('radio', { name: 'Full cards' }));
      expect(cell().querySelector('img')).not.toBeNull();

      cleanup();
      openGame(fixture('active-your-turn'));
      expect(cell().querySelector('img')).not.toBeNull();
    } finally {
      vi.unstubAllGlobals();
      if (original) Object.defineProperty(prototype, 'showModal', original);
      else Reflect.deleteProperty(prototype, 'showModal');
    }
  });

  it('shows the result without a turn when the game ends', () => {
    openGame(fixture('game-over'));
    expect(screen.getByRole('heading', { name: 'Blue wins' })).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent('Game finished');
    expect(screen.queryByText('Your turn')).toBeNull();
  });
});
