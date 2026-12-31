import type { SnapshotPlayer } from '@sequence/client-state';
import { palette } from '@sequence/design-tokens';
import { cleanup, render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import type { ViewStyle } from 'react-native';

import { PlayerRail } from './PlayerRail.tsx';

// Give the player indicators distinct asset IDs under jest-expo.
jest.mock('../../../../../assets/chips/blue.png', () => 11);
jest.mock('../../../../../assets/chips/green.png', () => 12);
jest.mock('../../../../../assets/chips/red.png', () => 13);

jest.mock('../cards/CardFace.tsx', () => {
  const { Text } = require('react-native') as typeof import('react-native');

  return {
    CardFace: ({ testID }: { testID?: string }) => <Text testID={testID} />,
  };
});

afterEach(() => {
  cleanup();
});

const players = [
  player(0, 1, 'Host', true),
  player(1, 2, 'Guest', true),
  player(2, 3, 'Rival', false),
] as const satisfies readonly SnapshotPlayer[];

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
  it('names the turn, seats, connection and last card for each player', async () => {
    const { getByTestId, getByText, queryByText } = await render(
      <PlayerRail
        currentSeat={1}
        lastPlayedCards={{ 0: { rank: 'A', suit: 'C' } }}
        mySeat={1}
        players={players}
        status="active"
      />,
    );

    expect(getByText('Host')).toBeTruthy();
    expect(getByText('Seat 1')).toBeTruthy();
    expect(getByText('Seat 3')).toBeTruthy();
    expect(getByTestId('game.player.0.lastCard')).toBeTruthy();
    expect(getByTestId('game.player.0')).toHaveAccessibleName(
      'Host, seat 1, team 1, connected, last played ace of clubs',
    );

    expect(getByTestId('game.player.1.turn')).toHaveTextContent('Your turn');
    expect(getByTestId('game.player.1').props.accessibilityState).toMatchObject(
      { selected: true },
    );
    expect(styleFor(getByTestId('game.player.1')).borderColor).toBe(
      palette.light.gold,
    );
    // The turn must not change the size of a player card and move the board.
    expect(styleFor(getByTestId('game.player.1')).borderWidth).toBe(
      styleFor(getByTestId('game.player.0')).borderWidth,
    );

    expect(getByTestId('game.player.2.offline')).toBeTruthy();
    expect(queryByText('Connected')).toBeNull();
  });

  it('does not call a turn on a shared device yours', async () => {
    const { getByTestId } = await render(
      <PlayerRail
        currentSeat={0}
        local
        mySeat={0}
        players={players}
        status="active"
      />,
    );
    expect(getByTestId('game.player.0.turn')).toHaveTextContent('Current turn');
  });

  it('pairs each player with the corresponding unlocked board chip', async () => {
    const { getByTestId } = await render(
      <PlayerRail currentSeat={0} players={players} status="active" />,
    );
    const chips = [0, 1, 2].map(
      (seat) => getByTestId(`game.player.${seat}.team`).props.source,
    );
    expect(chips).toEqual([11, 12, 13]);
  });
});
