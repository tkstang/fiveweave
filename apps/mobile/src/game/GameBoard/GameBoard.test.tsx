import type { Position, Team } from '@sequence/game-logic';
import { BOARD_MAP, BOARD_SIZE } from '@sequence/game-logic';
import {
  cleanup,
  render,
  userEvent,
  waitFor,
} from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import type { ViewStyle } from 'react-native';

// jest-expo otherwise maps every PNG to the same asset ID.
jest.mock('../../../../../assets/chips/blue.png', () => 11);
jest.mock('../../../../../assets/chips/green.png', () => 12);
jest.mock('../../../../../assets/chips/red.png', () => 13);
jest.mock('../../../../../assets/chips/blue-locked.png', () => 21);
jest.mock('../../../../../assets/chips/green-locked.png', () => 22);
jest.mock('../../../../../assets/chips/red-locked.png', () => 23);

jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native') as typeof import('react-native');

  return {
    __esModule: true,
    default: {
      View,
    },
    useAnimatedStyle: (factory: () => unknown) => factory(),
    useSharedValue: (value: unknown) => ({ value }),
    withTiming: (value: unknown) => value,
  };
});

import { fallbackTheme, ThemeContext } from '../../theme/use-theme.ts';
import {
  GameBoard,
  type GameBoardProps,
  useBoardRotation,
} from './GameBoard.tsx';
import { createBoardLayoutMap } from './layout-map.ts';

jest.mock('../cards/CardFace.tsx', () => {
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

afterEach(() => {
  cleanup();
});

type BoardFixture = Record<Position, { chip?: Team; lockedBy?: number }>;

function styleFor(testNode: { props: { style?: unknown } }): ViewStyle {
  return StyleSheet.flatten(testNode.props.style) ?? {};
}

function RotatableBoard(props: GameBoardProps) {
  const { rotation, rotateButton } = useBoardRotation();
  return (
    <>
      {rotateButton}
      <GameBoard {...props} rotation={rotation} />
    </>
  );
}

describe('GameBoard', () => {
  it('updates memoized faces in place and retains targets, chips and corners', async () => {
    const onCellPress = jest.fn();
    const board = { '1AC': { chip: 1, lockedBy: 7 } } as const;
    const view = (largeBoardFaces: boolean) => (
      <ThemeContext.Provider value={{ ...fallbackTheme, largeBoardFaces }}>
        <RotatableBoard
          board={board}
          onCellPress={onCellPress}
          highlightedCells={['1TH']}
        />
      </ThemeContext.Provider>
    );
    const { getByTestId, queryByTestId, rerender } = await render(view(false));
    expect(getByTestId('board.cell.1TH.card')).toBeTruthy();
    await rerender(view(true));
    expect(queryByTestId('board.cell.1TH.card')).toBeNull();
    expect(getByTestId('board.cell.1TH.symbols')).toHaveTextContent(/10\s*♥/);
    expect(getByTestId('board.cell.1TH.spotlight.target')).toBeTruthy();
    expect(getByTestId('board.cell.1AC.lock')).toBeTruthy();
    expect(getByTestId('board.cell.1WW.wild')).toBeTruthy();
    expect(getByTestId('board.cell.1AC.symbols')).toHaveTextContent(/A♣/);
    const user = userEvent.setup();
    await user.press(getByTestId('board.rotate'));
    expect(getByTestId('board.cell.1TH.symbols')).toHaveStyle({
      transform: [{ rotate: '-90deg' }],
    });
    expect(getByTestId('board.cell.1AC.lock')).toHaveStyle({
      transform: [{ rotate: '-90deg' }],
    });
    // Sideways cells put the rank and suit on one line.
    expect(getByTestId('board.cell.1TH.symbols')).toHaveTextContent(
      '10♥\uFE0E',
    );
    // The turned index above a chip keeps both lines instead of clipping one.
    const occupied = getByTestId('board.cell.1AC.symbols');
    expect(occupied).toHaveTextContent(/A\s*♣/);
    const { height, lineHeight } = StyleSheet.flatten(occupied.props.style);
    expect(height).toBeGreaterThanOrEqual(2 * lineHeight);
    await user.press(getByTestId('board.cell.1TH'));
    expect(onCellPress).toHaveBeenCalledWith('1TH');
  });

  it('renders the 10x10 game-logic board with stable cell testIDs', async () => {
    const { getByTestId, getAllByTestId } = await render(
      <GameBoard board={{}} />,
    );

    expect(getAllByTestId(/^board\.cell\.[^.]+$/)).toHaveLength(
      BOARD_SIZE * BOARD_SIZE,
    );

    for (const row of BOARD_MAP) {
      for (const position of row) {
        expect(getByTestId(`board.cell.${position}`)).toBeTruthy();
      }
    }
  });

  it('renders wild treatment for all four corner cells', async () => {
    const { getByTestId, queryByTestId } = await render(
      <GameBoard board={{}} />,
    );

    for (const position of ['1WW', '2WW', '3WW', '4WW'] as const) {
      expect(getByTestId(`board.cell.${position}.wild`)).toBeTruthy();
      expect(queryByTestId(`board.cell.${position}.card`)).toBeNull();
    }
  });

  it('matches each team to its plain and gold-ringed art and announces ownership on the cell', async () => {
    const board: BoardFixture = {
      '1AC': { chip: 1 },
      '1KC': { chip: 2 },
      '1QC': { chip: 3 },
      '2AC': { chip: 1, lockedBy: 0 },
      '2KC': { chip: 2, lockedBy: 1 },
      '2QC': { chip: 3, lockedBy: 2 },
    };
    const { getByTestId } = await render(
      <GameBoard board={board} onCellPress={jest.fn()} />,
    );
    for (const [card, team, play, locked] of [
      ['AC', 1, 11, 21],
      ['KC', 2, 12, 22],
      ['QC', 3, 13, 23],
    ] as const) {
      expect(getByTestId(`board.cell.1${card}.chip`).props.source).toBe(play);
      expect(getByTestId(`board.cell.2${card}.chip`).props.source).toBe(locked);
      expect(getByTestId(`board.cell.1${card}`)).toHaveAccessibleName(
        `${card} board cell, team ${team} chip`,
      );
      expect(getByTestId(`board.cell.2${card}`)).toHaveAccessibleName(
        `${card} board cell, team ${team} chip locked`,
      );
    }
  });

  it('renders sequence ownership when supplied with completed sequences', async () => {
    const { getByTestId } = await render(
      <GameBoard board={{}} sequences={[{ cells: ['1AC'], id: 8, team: 2 }]} />,
    );

    expect(getByTestId('board.cell.1AC.chip').props.source).toBe(22);
    expect(getByTestId('board.cell.1AC.lock')).toBeTruthy();
  });

  it('only re-renders a cell whose chip state changes', async () => {
    const renders = new Map<Position, number>();
    const onCellRender = (position: Position) => {
      renders.set(position, (renders.get(position) ?? 0) + 1);
    };

    const { rerender } = await render(
      <GameBoard board={{ '1AC': { chip: 1 } }} onCellRender={onCellRender} />,
    );

    expect(renders.get('1AC')).toBe(1);
    expect(renders.get('1KC')).toBe(1);

    await rerender(
      <GameBoard board={{ '1AC': { chip: 2 } }} onCellRender={onCellRender} />,
    );

    expect(renders.get('1AC')).toBe(2);
    expect(renders.get('1KC')).toBe(1);
    expect(renders.size).toBe(BOARD_SIZE * BOARD_SIZE);
  });

  it('does not re-render cells when the parent press callback identity changes', async () => {
    const user = userEvent.setup();
    const board: BoardFixture = { '1AC': { chip: 1 } };
    const renders = new Map<Position, number>();
    const onCellRender = (position: Position) => {
      renders.set(position, (renders.get(position) ?? 0) + 1);
    };
    const firstPress = jest.fn();
    const nextPress = jest.fn();

    const { getByTestId, rerender } = await render(
      <GameBoard
        board={board}
        onCellPress={firstPress}
        onCellRender={onCellRender}
      />,
    );

    expect(renders.get('1AC')).toBe(1);
    expect(renders.get('1KC')).toBe(1);

    await rerender(
      <GameBoard
        board={board}
        onCellPress={nextPress}
        onCellRender={onCellRender}
      />,
    );

    expect(renders.get('1AC')).toBe(1);
    expect(renders.get('1KC')).toBe(1);

    await user.press(getByTestId('board.cell.1AC'));

    expect(firstPress).not.toHaveBeenCalled();
    expect(nextPress).toHaveBeenCalledWith('1AC');
  });

  it('registers board-local card-aspect cell frames in the board layout map', async () => {
    const layoutMap = createBoardLayoutMap();
    await render(<GameBoard board={{}} layoutMap={layoutMap} maxWidth={336} />);

    await waitFor(() => {
      expect(layoutMap.getFrame('1AH')).toEqual({
        height: 45,
        width: 32,
        x: 40,
        y: 8,
      });
      expect(layoutMap.getFrame('15H')).toEqual({
        height: 45,
        width: 32,
        x: 8,
        y: 53,
      });
    });
  });

  it('fits the available height and maps the scaled cells through rotation', async () => {
    const layoutMap = createBoardLayoutMap();
    const props = { board: {}, layoutMap, maxWidth: 366 };
    const { getByTestId, rerender } = await render(
      <GameBoard {...props} maxHeight={408} />,
    );

    expect(styleFor(getByTestId('board.grid'))).toMatchObject({
      width: 296,
      height: 406,
    });
    expect(layoutMap.getFrame('1AH')).toEqual({
      width: 28,
      height: 39,
      x: 36,
      y: 8,
    });
    await rerender(<GameBoard {...props} maxHeight={408} rotation={90} />);
    expect(layoutMap.hitTest({ x: 276, y: 132 })).toBe('1AH');

    await rerender(<GameBoard {...props} maxHeight={202} />);
    expect(styleFor(getByTestId('board.cell.1AH')).width).toBe(28);
    await rerender(<GameBoard {...props} maxHeight={466} />);
    expect(styleFor(getByTestId('board.grid'))).toMatchObject({
      width: 336,
      height: 466,
    });
    await rerender(<GameBoard {...props} maxHeight={700} />);
    expect(styleFor(getByTestId('board.grid'))).toMatchObject({
      width: 366,
      height: 506,
    });
  });

  it('cycles the board rotate control through all four orientations', async () => {
    const user = userEvent.setup();
    const layoutMap = createBoardLayoutMap();
    const { getByTestId } = await render(
      <RotatableBoard board={{}} layoutMap={layoutMap} maxWidth={336} />,
    );

    await waitFor(() => {
      expect(layoutMap.getFrame('1AH')).toEqual({
        height: 45,
        width: 32,
        x: 40,
        y: 8,
      });
    });

    await user.press(getByTestId('board.rotate'));
    await waitFor(() => {
      expect(layoutMap.getFrame('1AH')).toEqual({
        height: 23,
        width: 32,
        x: 298,
        y: 141,
      });
    });

    await user.press(getByTestId('board.rotate'));
    await waitFor(() => {
      expect(layoutMap.getFrame('1AH')).toEqual({
        height: 45,
        width: 32,
        x: 264,
        y: 413,
      });
    });

    await user.press(getByTestId('board.rotate'));
    await waitFor(() => {
      expect(layoutMap.getFrame('1AH')).toEqual({
        height: 23,
        width: 32,
        x: 6,
        y: 302,
      });
    });

    await user.press(getByTestId('board.rotate'));
    await waitFor(() => {
      expect(layoutMap.getFrame('1AH')).toEqual({
        height: 45,
        width: 32,
        x: 40,
        y: 8,
      });
    });
  });

  it('hit-tests rotated board frames against the layout map', async () => {
    const user = userEvent.setup();
    const layoutMap = createBoardLayoutMap();
    const { getByTestId } = await render(
      <RotatableBoard board={{}} layoutMap={layoutMap} maxWidth={336} />,
    );

    await user.press(getByTestId('board.rotate'));

    await waitFor(() => {
      expect(layoutMap.hitTest({ x: 310, y: 150 })).toBe('1AH');
      expect(layoutMap.hitTest({ x: 24, y: 24 })).not.toBe('1AH');
    });
  });
});
