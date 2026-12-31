import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { formatRemaining, PlayerRail } from './PlayerRail.tsx';
import type { PlayerRailProps } from './PlayerRail.tsx';

function player(seat: number, team: 1 | 2 | 3, name: string) {
  return {
    seat,
    team,
    name,
    isCreator: seat === 0,
    isGuest: seat !== 0,
    connected: true,
  };
}

function props(overrides: Partial<PlayerRailProps> = {}): PlayerRailProps {
  return {
    players: [player(0, 1, 'Host'), player(1, 2, 'Guest')],
    currentSeat: 1,
    round: 4,
    sequences: [{ id: 1, team: 1, cells: ['14S', '1QH', '15S', '1KH', '16S'] }],
    lastPlayedCards: { 0: { rank: 'A', suit: 'C' } },
    timerSeconds: 90,
    turnDeadlineAt: '2026-06-13T00:01:00.000Z',
    turnRemainingMs: null,
    status: 'active',
    nowMs: new Date('2026-06-13T00:00:12.000Z').getTime(),
    ...overrides,
  };
}

describe('<PlayerRail>', () => {
  it('renders player names, round, sequence counts, and last-played card', () => {
    render(<PlayerRail {...props({ mySeat: 1 })} />);

    expect(screen.getByText('Host')).toBeInTheDocument();
    expect(screen.getByText('Guest')).toBeInTheDocument();
    expect(screen.getByText('Team 2, Green')).toBeInTheDocument();
    expect(screen.getByText('Your turn')).toBeVisible();
    expect(screen.getByText('Round 4')).toBeInTheDocument();
    expect(screen.getByText('Lines 1 – 0')).toBeInTheDocument();
    expect(screen.getByText('Lines: Blue 1, Green 0')).toBeInTheDocument();
    expect(screen.getByAltText('ace of clubs last played')).toBeInTheDocument();
  });

  it.each([
    {
      label: 'two teams across four seats',
      teams: [1, 2, 1, 2],
      lines: 'Lines 1 – 0',
    },
    {
      label: 'two teams across six seats',
      teams: [1, 2, 1, 2, 1, 2],
      lines: 'Lines 1 – 0',
    },
    {
      label: 'three teams seated out of order',
      teams: [3, 1, 2],
      lines: 'Lines 1 – 0 – 0',
    },
  ] as const)('shows one line total per team: $label', ({ teams, lines }) => {
    render(
      <PlayerRail
        {...props({
          players: teams.map((team, seat) =>
            player(seat, team, `Player ${seat + 1}`),
          ),
        })}
      />,
    );

    expect(screen.getByText(lines)).toBeInTheDocument();
  });

  it('says whose turn it is without calling a shared turn yours', () => {
    const { rerender } = render(<PlayerRail {...props()} />);
    expect(screen.getByText('Current turn')).toBeInTheDocument();
    expect(screen.getByText('Seat 1')).toBeInTheDocument();
    expect(screen.queryByText('Your turn')).not.toBeInTheDocument();

    rerender(<PlayerRail {...props({ movePending: true })} />);
    expect(screen.getByText('Playing…')).toBeInTheDocument();
  });

  it('formats the active timer from the server deadline', () => {
    render(<PlayerRail {...props()} />);
    expect(screen.getByText('0:48')).toBeInTheDocument();
  });

  it('shows paused remaining time for frozen games', () => {
    render(
      <PlayerRail
        {...props({
          status: 'frozen',
          turnRemainingMs: 31_000,
        })}
      />,
    );
    expect(screen.getByText('Paused')).toBeInTheDocument();
    expect(screen.getByText('0:31')).toBeInTheDocument();
  });

  it('omits timer display for untimed games', () => {
    render(<PlayerRail {...props({ timerSeconds: null })} />);
    expect(screen.queryByText('Timer')).not.toBeInTheDocument();
  });

  it('formats remaining milliseconds as m:ss', () => {
    expect(formatRemaining(61_000)).toBe('1:01');
    expect(formatRemaining(-1)).toBe('0:00');
  });
});
