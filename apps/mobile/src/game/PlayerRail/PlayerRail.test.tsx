import type { SnapshotPlayer, SnapshotSequence } from '@sequence/client-state';
import { palette } from '@sequence/design-tokens';
import { cleanup, render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import type { ViewStyle } from 'react-native';

import { PlayerRail } from './PlayerRail.tsx';

afterEach(() => {
  cleanup();
  jest.useRealTimers();
});

const players = [
  player(0, 1, 'Host', true),
  player(1, 2, 'Guest', true),
  player(2, 3, 'Rival', false),
] as const satisfies readonly SnapshotPlayer[];

const sequences = [
  { id: 1, team: 1, cells: ['14S', '1QH', '15S', '1KH', '16S'] },
  { id: 2, team: 2, cells: ['22D', '29C', '23D', '2TC', '24D'] },
] as const satisfies readonly SnapshotSequence[];

function player(
  seat: number,
  team: 1 | 2 | 3,
  name: string,
  connected: boolean,
): SnapshotPlayer {
  return {
    connected,
    isCreator: seat === 0,
    isGuest: seat !== 0,
    name,
    seat,
    team,
  };
}

function styleFor(testNode: { props: { style?: unknown } }): ViewStyle {
  return StyleSheet.flatten(testNode.props.style) ?? {};
}

describe('PlayerRail', () => {
  it('renders seats, team colors, connection state, and current-turn highlight', async () => {
    const { getAllByText, getByTestId, getByText } = await render(
      <PlayerRail
        currentSeat={1}
        players={players}
        round={4}
        sequences={sequences}
        status="active"
        timerSeconds={90}
        turnDeadlineAt="2026-07-03T12:01:00.000Z"
      />,
    );

    expect(getByText('Host')).toBeTruthy();
    expect(getByText('Guest')).toBeTruthy();
    expect(getByText('Rival')).toBeTruthy();
    expect(getByText('Seat 1')).toBeTruthy();
    expect(getByText('Seat 2')).toBeTruthy();
    expect(getByText('Seat 3')).toBeTruthy();
    expect(getAllByText('Connected')).toHaveLength(2);
    expect(getByText('Offline')).toBeTruthy();
    expect(styleFor(getAllByText('Connected')[0]!)).not.toMatchObject({
      position: 'absolute',
    });
    expect(styleFor(getByText('Offline'))).not.toMatchObject({
      position: 'absolute',
    });
    expect(getByText('Round 4')).toBeTruthy();
    expect(getByText('Lines 1/1/0')).toBeTruthy();

    expect(styleFor(getByTestId('game.player.0.team')).backgroundColor).toBe(
      palette.light.teamBlue,
    );
    expect(styleFor(getByTestId('game.player.1.team')).backgroundColor).toBe(
      palette.light.teamGreen,
    );
    expect(styleFor(getByTestId('game.player.2.team')).backgroundColor).toBe(
      palette.light.teamRed,
    );
    expect(getByTestId('game.player.1').props.accessibilityState).toMatchObject(
      { selected: true },
    );
    expect(styleFor(getByTestId('game.player.1'))).toMatchObject({
      borderColor: palette.light.gold,
      borderWidth: 2,
    });
    expect(getByTestId('game.player.1.turn')).toBeTruthy();
    expect(getByTestId('game.player.2.offline')).toBeTruthy();
  });

  it.each([
    { label: 'two teams across four seats', teams: [1, 2, 1, 2], lines: '1/0' },
    {
      label: 'three teams seated out of order',
      teams: [3, 1, 2],
      lines: '1/0/0',
    },
  ] as const)(
    'shows one line total per team: $label',
    async ({ teams, lines }) => {
      const { getByText } = await render(
        <PlayerRail
          currentSeat={0}
          players={teams.map((team, seat) =>
            player(seat, team, `Player ${seat + 1}`, true),
          )}
          round={4}
          sequences={sequences.slice(0, 1)}
          status="active"
          timerSeconds={null}
        />,
      );

      expect(getByText(`Lines ${lines}`)).toBeTruthy();
    },
  );
});
