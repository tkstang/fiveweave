import { getGameFixture } from '@sequence/client-state';
import type { GameSnapshotView, GameStreamItem } from '@sequence/client-state';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import GamePage from './page.tsx';

const GAME_ID = '932230d4-186c-48cb-aca3-b011593601d1';

const mocks = vi.hoisted(() => ({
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
      chooseSequenceCells: { mutationOptions: vi.fn(() => ({})) },
      rematch: { mutationOptions: vi.fn(() => ({})) },
      saveAndExit: { mutationOptions: vi.fn(() => ({})) },
      concede: { mutationOptions: vi.fn(() => ({})) },
    },
  }),
}));

function renderGame() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <GamePage />
    </QueryClientProvider>,
  );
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

describe('<GamePage>', () => {
  beforeEach(() => {
    mocks.subscription = {
      status: 'error',
      error: { data: { code: 'FORBIDDEN' } },
    };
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
      screen.getByText('turn').closest('[aria-current]'),
    ).toHaveTextContent('Riya');
    expect(screen.getByRole('status')).toHaveTextContent("Riya's turn");

    receive({ ...snapshot, currentSeat: snapshot.mySeat });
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
    expect(screen.queryByText('turn')).toBeNull();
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

  it('names the turn on a shared device and keeps the next hand hidden until revealed', () => {
    const snapshot: GameSnapshotView = {
      ...fixture('active-your-turn'),
      playerCount: 2,
      players: fixture('active-your-turn').players.slice(0, 2),
      teams: [1, 2],
      local: true,
      localHands: [[{ rank: '5', suit: 'C' }], [{ rank: '8', suit: 'H' }]],
    };
    openGame(snapshot);
    expect(screen.queryByText('Your turn')).toBeNull();

    receive({ ...snapshot, currentSeat: 1 });
    expect(screen.getByRole('status')).toHaveTextContent('Pass device');
    expect(screen.queryByLabelText('Your hand')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show hand' }));
    expect(screen.getByLabelText('Your hand')).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent("Riya's turn");
    expect(screen.queryByText('Your turn')).toBeNull();
  });

  it('shows a pending move in the bar and returns to the turn when it is rejected', async () => {
    openGame(fixture('active-your-turn'));
    fireEvent.click(screen.getByLabelText('5C'));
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
  });

  it('shows the result without a turn when the game ends', () => {
    openGame(fixture('game-over'));
    expect(screen.getByRole('heading', { name: 'Blue wins' })).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent('Game finished');
    expect(screen.queryByText('Your turn')).toBeNull();
  });
});
