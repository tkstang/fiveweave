import type { SnapshotBoardCell } from '@sequence/client-state';
import type { Card, Position } from '@sequence/game-logic';
import {
  cleanup,
  fireEvent,
  render,
  userEvent,
  waitFor,
} from '@testing-library/react-native';
import { StyleSheet, TurboModuleRegistry } from 'react-native';
import type { TurboModule, ViewStyle } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';

import { CardHand } from './CardHand.tsx';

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

const hand = [
  { rank: 'A', suit: 'C' },
  { rank: 'K', suit: 'H' },
  { rank: 'J', suit: 'S' },
] as const satisfies readonly Card[];

function styleFor(testNode: { props: { style?: unknown } }): ViewStyle {
  return StyleSheet.flatten(testNode.props.style) ?? {};
}

function deadAceBoard(): Readonly<
  Record<Position, SnapshotBoardCell | undefined>
> {
  return {
    '1AC': { chip: 1 },
    '2AC': { chip: 2 },
  };
}

describe('CardHand', () => {
  it('renders hand fixtures as bottom-docked cards with stable testIDs', async () => {
    const { getByTestId } = await render(
      <CardHand board={{}} hand={hand} mode="tap" />,
    );

    expect(getByTestId('hand.card.AC')).toBeTruthy();
    expect(getByTestId('hand.card.KH')).toBeTruthy();
    expect(getByTestId('hand.card.JS')).toBeTruthy();
    expect(styleFor(getByTestId('hand.dock'))).toMatchObject({
      bottom: 0,
      position: 'absolute',
    });
  });

  it('fits all seven card buttons inside the measured phone fan', async () => {
    const cards = [...hand, ...hand, hand[0]];
    const { getByTestId, getAllByRole } = await render(
      <CardHand board={{}} hand={cards} mode="tap" />,
    );
    const width = 346; // 390 pt phone minus screen and dock padding
    await fireEvent(getByTestId('hand.fan'), 'layout', {
      nativeEvent: { layout: { width } },
    });

    const buttons = getAllByRole('button');
    expect(buttons).toHaveLength(7);
    const totalWidth = buttons.reduce((sum, button) => {
      const { marginLeft = 0, marginHorizontal = 0 } = styleFor(button);
      // 72 pt face plus padding and border on both sides.
      return sum + 78 + Number(marginLeft) + 2 * Number(marginHorizontal);
    }, 0);
    expect(totalWidth).toBeLessThanOrEqual(width);
    expect(totalWidth).toBeGreaterThanOrEqual(78 + 6 * 44);
  });

  it('hides the fan until it can lay out the hand', async () => {
    const { getByTestId } = await render(
      <CardHand board={{}} hand={hand} mode="tap" />,
    );
    const fan = getByTestId('hand.fan');
    expect(fan).not.toBeVisible();
    await fireEvent(fan, 'layout', { nativeEvent: { layout: { width: 346 } } });
    expect(fan).toBeVisible();
  });

  it('keeps the next rank above a selected card and the dead controls in the exposed strip', async () => {
    const cards: Card[] = [
      ...hand,
      { rank: '2', suit: 'D' },
      { rank: '3', suit: 'D' },
      { rank: '4', suit: 'D' },
      { rank: '5', suit: 'D' },
    ];
    const { getByTestId } = await render(
      <CardHand
        board={deadAceBoard()}
        hand={cards}
        mode="drag"
        selectedIndex={0}
        onTurnInDeadCard={jest.fn()}
      />,
    );
    await fireEvent(getByTestId('hand.fan'), 'layout', {
      nativeEvent: { layout: { width: 346 } },
    });

    const selected = styleFor(getByTestId('hand.card.AC'));
    const next = styleFor(getByTestId('hand.card.KH'));
    expect(selected.zIndex ?? 0).toBeLessThanOrEqual(next.zIndex ?? 0);
    const strip = 78 + Number(next.marginLeft);
    for (const id of ['dead', 'turnIn']) {
      const style = styleFor(getByTestId('hand.card.AC.' + id));
      expect(Number(style.left)).toBeGreaterThanOrEqual(0);
      expect(Number(style.left) + Number(style.width)).toBeLessThanOrEqual(
        strip,
      );
    }
    expect(
      styleFor(getByTestId('hand.card.AC.turnIn')).height,
    ).toBeGreaterThanOrEqual(44);
  });

  it('toggles selected cards internally and reports selection changes', async () => {
    const user = userEvent.setup();
    const onSelectionChange = jest.fn();
    const { getByTestId } = await render(
      <CardHand
        board={{}}
        hand={hand}
        mode="tap"
        onSelectionChange={onSelectionChange}
      />,
    );

    await user.press(getByTestId('hand.card.AC'));

    await waitFor(() => {
      expect(
        getByTestId('hand.card.AC').props.accessibilityState,
      ).toMatchObject({ selected: true });
    });
    expect(onSelectionChange).toHaveBeenLastCalledWith(hand[0], 0);

    await user.press(getByTestId('hand.card.AC'));

    await waitFor(() => {
      expect(
        getByTestId('hand.card.AC').props.accessibilityState,
      ).toMatchObject({ selected: false });
    });
    expect(onSelectionChange).toHaveBeenLastCalledWith(null, null);
  });

  it.each([1, null])(
    'disables the previous card pan when selection changes from 0 to %s',
    async (next) => {
      // Exercise GestureDetector's real in-place updates. Only the native bridge
      // is mocked by the shared Jest setup.
      const { updateGestureHandler } = TurboModuleRegistry.getEnforcing<
        TurboModule & {
          updateGestureHandler: jest.Mock<void, [number, { enabled: boolean }]>;
        }
      >('RNGestureHandlerModule');
      const surface = (
        index: number | null,
        pan = Gesture.Pan().enabled(true),
      ) => (
        <CardHand
          board={{}}
          hand={hand}
          mode="drag"
          dragGesture={pan}
          selectedIndex={index}
        />
      );
      const { rerender } = await render(surface(null));
      const first = Gesture.Pan().enabled(true);
      await rerender(surface(0, first));
      const firstEnabled = () =>
        updateGestureHandler.mock.calls
          .filter(([tag]) => tag === first.handlerTag)
          .at(-1)?.[1].enabled;
      await waitFor(() => expect(firstEnabled()).toBe(true));
      await rerender(surface(next));
      await waitFor(() => expect(firstEnabled()).toBe(false));
    },
  );

  it('renders externally controlled selected visual state', async () => {
    const { getByTestId } = await render(
      <CardHand board={{}} hand={hand} mode="tap" selectedIndex={1} />,
    );

    expect(getByTestId('hand.card.KH').props.accessibilityState).toMatchObject({
      selected: true,
    });
    expect(styleFor(getByTestId('hand.card.KH'))).toMatchObject({
      borderWidth: 2,
    });
  });

  it('badges dead cards from the snapshot board', async () => {
    const { getByTestId, queryByTestId } = await render(
      <CardHand board={deadAceBoard()} hand={hand} mode="drag" />,
    );

    expect(getByTestId('hand.card.AC.dead')).toBeTruthy();
    expect(queryByTestId('hand.card.KH.dead')).toBeNull();
  });

  it('does not badge dead cards in tap mode', async () => {
    const { queryByTestId } = await render(
      <CardHand board={deadAceBoard()} hand={hand} mode="tap" />,
    );

    expect(queryByTestId('hand.card.AC.dead')).toBeNull();
  });

  it('shows dead-card turn-in affordance only in drag-mode games', async () => {
    const { getByTestId, queryByTestId, rerender } = await render(
      <CardHand
        board={deadAceBoard()}
        hand={hand}
        mode="tap"
        onTurnInDeadCard={jest.fn()}
      />,
    );

    expect(queryByTestId('hand.card.AC.turnIn')).toBeNull();

    await rerender(
      <CardHand
        board={deadAceBoard()}
        hand={hand}
        mode="drag"
        onTurnInDeadCard={jest.fn()}
      />,
    );

    expect(getByTestId('hand.card.AC.turnIn')).toBeTruthy();
  });

  it('turns in a dead card without toggling selection', async () => {
    const user = userEvent.setup();
    const onSelectionChange = jest.fn();
    const onTurnInDeadCard = jest.fn();
    const { getByTestId } = await render(
      <CardHand
        board={deadAceBoard()}
        hand={hand}
        mode="drag"
        onSelectionChange={onSelectionChange}
        onTurnInDeadCard={onTurnInDeadCard}
      />,
    );

    await user.press(getByTestId('hand.card.AC.turnIn'));

    expect(onTurnInDeadCard).toHaveBeenCalledWith(hand[0], 0);
    expect(onSelectionChange).not.toHaveBeenCalled();
  });

  it('disables dead-card turn-in controls with the rest of the hand', async () => {
    const user = userEvent.setup();
    const onTurnInDeadCard = jest.fn();
    const { getByTestId } = await render(
      <CardHand
        board={deadAceBoard()}
        disabled
        hand={hand}
        mode="drag"
        onTurnInDeadCard={onTurnInDeadCard}
      />,
    );

    expect(
      getByTestId('hand.card.AC.turnIn').props.accessibilityState,
    ).toMatchObject({
      disabled: true,
    });

    await user.press(getByTestId('hand.card.AC.turnIn'));

    expect(onTurnInDeadCard).not.toHaveBeenCalled();
  });
});
