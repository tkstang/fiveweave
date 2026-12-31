import type { SnapshotPlayer, SnapshotSequence } from '@sequence/client-state';
import type { Team } from '@sequence/game-logic';
import { cleanup, render, userEvent } from '@testing-library/react-native';

import { fallbackTheme, ThemeContext } from '../theme/use-theme.ts';
import { GameHeader } from './GameHeader.tsx';

jest.mock('./cards/CardFace.tsx', () => {
  const { Text } = require('react-native') as typeof import('react-native');

  return {
    CardFace: ({ testID }: { testID?: string }) => <Text testID={testID} />,
  };
});

afterEach(() => {
  cleanup();
});

const sequences = [
  { id: 1, team: 1, cells: ['14S', '1QH', '15S', '1KH', '16S'] },
] as const satisfies readonly SnapshotSequence[];

function playersFor(teams: readonly Team[]): SnapshotPlayer[] {
  return teams.map((team, seat) => ({
    connected: true,
    isCreator: seat === 0,
    isGuest: false,
    name: `Player ${seat + 1}`,
    seat,
    team,
  }));
}

describe('GameHeader', () => {
  it.each([
    {
      label: 'two teams across four seats',
      teams: [1, 2, 1, 2],
      lines: 'Lines 1 – 0',
      spoken: 'Round 4. Lines: Blue 1, Green 0',
    },
    {
      label: 'three teams seated out of order',
      teams: [3, 1, 2],
      lines: 'Lines 1 – 0 – 0',
      spoken: 'Round 4. Lines: Blue 1, Green 0, Red 0',
    },
  ] as const)(
    'shows one line total per team: $label',
    async ({ teams, lines, spoken }) => {
      const { getByTestId } = await render(
        <GameHeader
          players={playersFor(teams)}
          round={4}
          sequences={sequences}
          status="active"
          timerSeconds={null}
        />,
      );

      const score = getByTestId('game.score');
      expect(score).toHaveTextContent(`Round 4 · ${lines}`);
      expect(score).toHaveAccessibleName(spoken);
    },
  );

  it('changes board faces from the settings sheet', async () => {
    const user = userEvent.setup();
    const setLargeBoardFaces = jest.fn();
    const { getByRole, getByTestId, queryByText } = await render(
      <ThemeContext.Provider value={{ ...fallbackTheme, setLargeBoardFaces }}>
        <GameHeader
          players={playersFor([1, 2])}
          round={1}
          status="active"
          timerSeconds={null}
        />
      </ThemeContext.Provider>,
    );

    expect(queryByText('Board faces')).toBeNull();
    await user.press(getByRole('button', { name: 'Board settings' }));
    expect(getByRole('radio', { name: 'Full cards' })).toBeChecked();
    await user.press(getByRole('radio', { name: 'Large ranks & suits' }));
    expect(setLargeBoardFaces).toHaveBeenLastCalledWith(true);
    await user.press(getByTestId('board.faces.done'));
    expect(queryByText('Board faces')).toBeNull();
  });
});
