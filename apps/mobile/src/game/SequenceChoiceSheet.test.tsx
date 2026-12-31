import type { PendingChoiceView } from '@sequence/client-state';
import type { Position } from '@sequence/game-logic';
import { cleanup, render, userEvent } from '@testing-library/react-native';

import { SequenceChoiceSheet } from './SequenceChoiceSheet.tsx';

const pendingChoice = {
  seat: 0,
  cells: ['23H', '29S', '24H', '2TS', '25H', '26C'],
  placed: '23H',
} satisfies PendingChoiceView;

const chainedChoice = {
  seat: 0,
  cells: ['2AC', '26D', '2KC', '25D', '2QC', '2TH'],
  placed: '2TH',
  additionalRuns: [['18C', '12D', '1AC', '17D', '24S', '2TH']],
} satisfies PendingChoiceView;

afterEach(() => {
  cleanup();
});

describe('SequenceChoiceSheet', () => {
  it('opens for my pending choice and submits an exactly-five window containing the placed cell', async () => {
    const user = userEvent.setup();
    const onChoose = jest.fn();
    const onHighlightedCellsChange = jest.fn();

    const { getByTestId, queryByTestId } = await render(
      <SequenceChoiceSheet
        board={{}}
        mySeat={0}
        onChoose={onChoose}
        onHighlightedCellsChange={onHighlightedCellsChange}
        pendingChoice={pendingChoice}
        version={12}
      />,
    );

    expect(getByTestId('sequenceChoice.sheet')).toBeTruthy();
    expect(getByTestId('sequenceChoice.window.0')).toBeTruthy();
    expect(queryByTestId('sequenceChoice.window.1')).toBeNull();
    expect(onHighlightedCellsChange).toHaveBeenLastCalledWith([
      '23H',
      '29S',
      '24H',
      '2TS',
      '25H',
    ]);

    await user.press(getByTestId('sequenceChoice.submit'));

    expect(onChoose).toHaveBeenCalledWith({
      cells: ['23H', '29S', '24H', '2TS', '25H'],
      version: 12,
    });
  });

  it('distinguishes the line with a wild corner and submits the chosen board positions', async () => {
    const user = userEvent.setup();
    const onChoose = jest.fn();
    const cells = ['1WW', '1AH', '17S', '12H', '18S', '1TD'];
    const choice = () => (
      <SequenceChoiceSheet
        board={{ '1WW': { lockedBy: 1 }, '17S': { chip: 1, lockedBy: 1 } }}
        mySeat={0}
        onChoose={onChoose}
        pendingChoice={{ seat: 0, cells, placed: '1AH' }}
        version={8}
      />
    );
    const { getByRole, getByText, rerender } = await render(choice());
    expect(getByText('★', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(
      getByRole('button', {
        name: /Line 1, wild corner, ace of hearts/,
        selected: true,
      }),
    ).toBeOnTheScreen();
    await user.press(
      getByRole('button', { name: /Line 2, ace of hearts, .*10 of diamonds/ }),
    );
    // An equivalent fresh snapshot must not silently reset the chosen line.
    await rerender(choice());
    await user.press(getByRole('button', { name: 'Lock line' }));
    expect(onChoose).toHaveBeenCalledWith({
      cells: cells.slice(1),
      version: 8,
    });
  });

  it('reopens against the next run when a chained pending choice arrives', async () => {
    const onHighlightedCellsChange = jest.fn();
    const { getByText, rerender } = await render(
      <SequenceChoiceSheet
        board={{}}
        mySeat={0}
        onChoose={jest.fn()}
        onHighlightedCellsChange={onHighlightedCellsChange}
        pendingChoice={pendingChoice}
        version={12}
      />,
    );

    await rerender(
      <SequenceChoiceSheet
        board={{}}
        mySeat={0}
        onChoose={jest.fn()}
        onHighlightedCellsChange={onHighlightedCellsChange}
        pendingChoice={chainedChoice}
        version={13}
      />,
    );

    expect(getByText('Your chip is on the 10 of hearts.')).toBeOnTheScreen();
    expect(getByText('10♥︎', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(
      getByText('After you lock this line, you may need to choose again.'),
    ).toBeTruthy();
    expect(onHighlightedCellsChange).toHaveBeenLastCalledWith([
      '26D',
      '2KC',
      '25D',
      '2QC',
      '2TH',
    ]);
  });

  it('shows a frozen banner without opening the sheet for another seat', async () => {
    const onHighlightedCellsChange = jest.fn();
    const otherSeatChoice = {
      ...pendingChoice,
      seat: 1,
    } satisfies PendingChoiceView;

    const { getByText, queryByTestId } = await render(
      <SequenceChoiceSheet
        board={{}}
        mySeat={0}
        onChoose={jest.fn()}
        onHighlightedCellsChange={onHighlightedCellsChange}
        pendingChoice={otherSeatChoice}
        version={12}
      />,
    );

    expect(queryByTestId('sequenceChoice.sheet')).toBeNull();
    expect(getByText('Waiting for seat 2 to choose a line.')).toBeTruthy();
    expect(onHighlightedCellsChange).toHaveBeenLastCalledWith([]);
  });

  it('guards against malformed choices that cannot form five contiguous cells', async () => {
    const user = userEvent.setup();
    const onChoose = jest.fn();
    const malformedChoice = {
      seat: 0,
      cells: ['23H', '29S', '24H', '2TS'] as Position[],
      placed: '23H',
    } satisfies PendingChoiceView;

    const { getByTestId, getByText } = await render(
      <SequenceChoiceSheet
        board={{}}
        mySeat={0}
        onChoose={onChoose}
        pendingChoice={malformedChoice}
        version={12}
      />,
    );

    expect(
      getByText('No valid line of five includes the chip you placed.'),
    ).toBeTruthy();
    expect(
      getByTestId('sequenceChoice.submit').props.accessibilityState,
    ).toMatchObject({
      disabled: true,
    });

    await user.press(getByTestId('sequenceChoice.submit'));
    expect(onChoose).not.toHaveBeenCalled();
  });
});
