import type { Card } from '@sequence/game-logic';
import { cleanup, fireEvent, render } from '@testing-library/react-native';

jest.mock('react-native-gesture-handler', () => {
  const { View } = require('react-native') as typeof import('react-native');

  type MockHandler = (...args: unknown[]) => void;
  function pan() {
    return {
      enabled() {
        return this;
      },
      onBegin() {
        return this;
      },
      onUpdate(callback: MockHandler) {
        this.update = callback;
        return this;
      },
      onFinalize(callback: MockHandler) {
        this.finalize = callback;
        return this;
      },
      update: undefined as MockHandler | undefined,
      finalize: undefined as MockHandler | undefined,
    };
  }
  return {
    Gesture: { Pan: pan },
    GestureDetector: ({
      children,
      gesture,
    }: {
      children: import('react').ReactNode;
      gesture: { update?: MockHandler; finalize?: MockHandler };
    }) => (
      <View
        {...{ onPanUpdate: gesture.update, onPanFinalize: gesture.finalize }}
      >
        {children}
      </View>
    ),
  };
});

jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native') as typeof import('react-native');

  return {
    __esModule: true,
    default: {
      View,
    },
    useAnimatedRef: () => ({ current: null }),
    getRelativeCoords: (_ref: unknown, x: number, y: number) => ({
      x: x - 42,
      y: y - 156,
    }),
    runOnJS: (fn: unknown) => fn,
    useAnimatedStyle: (factory: () => unknown) => factory(),
    useSharedValue: (value: unknown) => ({ value }),
    withTiming: (value: unknown) => value,
  };
});

import { CardHand } from '../CardHand/CardHand.tsx';
import { createBoardLayoutMap } from '../GameBoard/layout-map.ts';
import { DragLayer } from './DragLayer.tsx';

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

const selectedCard = { rank: '5', suit: 'C' } as const satisfies Card;

describe('DragLayer', () => {
  it('renders an idle ghost layer for the selected card without pre-highlighting the board', async () => {
    const layoutMap = createBoardLayoutMap();
    const { getByTestId, queryByTestId } = await render(
      <DragLayer card={selectedCard} layoutMap={layoutMap} />,
    );

    expect(getByTestId('drag.layer')).toBeTruthy();
    expect(
      getByTestId('drag.ghost', { includeHiddenElements: true }),
    ).toBeTruthy();
    expect(
      getByTestId('drag.ghost.card', { includeHiddenElements: true }),
    ).toBeTruthy();
    expect(queryByTestId('board.cell.1AC.spotlight.target')).toBeNull();
  });

  it('does not render a ghost when no card is selected for drag', async () => {
    const layoutMap = createBoardLayoutMap();
    const { getByTestId, queryByTestId } = await render(
      <DragLayer card={null} layoutMap={layoutMap} />,
    );

    expect(getByTestId('drag.layer')).toBeTruthy();
    expect(queryByTestId('drag.ghost')).toBeNull();
  });

  it('never submits a failed or cancelled pan ending above a cell', async () => {
    const layoutMap = createBoardLayoutMap();
    layoutMap.registerFrame('1AC', { height: 20, width: 20, x: 10, y: 10 });
    const onDrop = jest.fn();
    const { getByTestId } = await render(
      <DragLayer card={selectedCard} layoutMap={layoutMap} onDrop={onDrop} />,
    );
    const point = { x: 12, y: 12, absoluteX: 54, absoluteY: 168 };
    await fireEvent(getByTestId('drag.layer'), 'panFinalize', point, false);
    expect(onDrop).not.toHaveBeenCalled();
    await fireEvent(getByTestId('drag.layer'), 'panFinalize', point, true);
    expect(onDrop).toHaveBeenCalledWith('1AC');
  });

  it('clears an interrupted hand drag even when the recognizer never finalizes', async () => {
    const layoutMap = createBoardLayoutMap();
    layoutMap.registerFrame('15C', { height: 40, width: 30, x: 248, y: 88 });
    const onDrop = jest.fn();
    const surface = (enabled: boolean) => (
      <DragLayer
        card={enabled ? selectedCard : null}
        enabled={enabled}
        layoutMap={layoutMap}
        onDrop={onDrop}
      >
        {(layer, handGesture) => (
          <>
            {layer}
            <CardHand
              board={{}}
              hand={[selectedCard]}
              mode="drag"
              disabled={!enabled}
              selectedIndex={enabled ? 0 : null}
              dragGesture={handGesture}
            />
          </>
        )}
      </DragLayer>
    );
    const { getByTestId, queryByTestId, rerender } = await render(
      surface(true),
    );
    const card = getByTestId('hand.card.5C');
    await fireEvent(card, 'panUpdate', { absoluteX: 296, absoluteY: 264 });
    expect(getByTestId('drag.hover-confirm.15C')).toBeTruthy();
    await rerender(surface(false));
    expect(queryByTestId('drag.hover-confirm.15C')).toBeNull();
    expect(getByTestId('hand.card.5C')).toBe(card);
    await rerender(surface(true));
    expect(queryByTestId('drag.hover-confirm.15C')).toBeNull();
    expect(onDrop).not.toHaveBeenCalled();
  });

  it('drags only the selected card and resolves hover and drop in board coordinates', async () => {
    const layoutMap = createBoardLayoutMap();
    layoutMap.registerFrame('15C', { height: 40, width: 30, x: 248, y: 88 });
    const onDrop = jest.fn();
    const { getByTestId, queryByTestId } = await render(
      <DragLayer card={selectedCard} layoutMap={layoutMap} onDrop={onDrop}>
        {(layer, handGesture) => (
          <>
            {layer}
            <CardHand
              board={{}}
              hand={[selectedCard, { rank: 'J', suit: 'D' }]}
              mode="drag"
              selectedIndex={0}
              dragGesture={handGesture}
            />
          </>
        )}
      </DragLayer>,
    );
    // The raised card has a different origin and is rotated relative to the board.
    const point = { x: 264, y: -376, absoluteX: 296, absoluteY: 264 };
    await fireEvent(getByTestId('hand.card.JD'), 'panFinalize', point, true);
    expect(onDrop).not.toHaveBeenCalled();
    const card = getByTestId('hand.card.5C');
    await fireEvent(card, 'panUpdate', point);
    expect(getByTestId('drag.hover-confirm.15C')).toBeTruthy();
    await fireEvent(card, 'panFinalize', point, true);
    expect(onDrop).toHaveBeenCalledTimes(1);
    expect(onDrop).toHaveBeenCalledWith('15C');
    expect(queryByTestId('drag.hover-confirm.15C')).toBeNull();
  });
});
