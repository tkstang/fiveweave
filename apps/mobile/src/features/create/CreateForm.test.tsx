import {
  fireEvent,
  render,
  userEvent,
  waitFor,
} from '@testing-library/react-native';

import { CreateForm } from './CreateForm.tsx';

describe('CreateForm', () => {
  it('supports player count, mode, and timer settings from the web option list', async () => {
    const user = userEvent.setup();
    const onCreate = jest.fn().mockResolvedValue(undefined);
    const { getByTestId, getByText } = await render(
      <CreateForm isSubmitting={false} onCreate={onCreate} />,
    );

    for (const count of [2, 3, 4, 6]) {
      expect(getByTestId(`create.players.${count}`)).toBeTruthy();
    }
    expect(getByTestId('create.mode.tap')).toBeTruthy();
    expect(getByTestId('create.mode.drag')).toBeTruthy();
    expect(getByText('Off')).toBeTruthy();
    expect(getByText('0:30')).toBeTruthy();
    expect(getByText('3:00')).toBeTruthy();
    expect(getByText('4:00')).toBeTruthy();
    expect(getByText('10:00')).toBeTruthy();

    await user.press(getByTestId('create.players.6'));
    await user.press(getByTestId('create.mode.drag'));
    await user.press(getByTestId('create.timer.240'));
    await user.press(getByTestId('create.submit'));

    await waitFor(() => {
      expect(onCreate).toHaveBeenCalledWith({
        playerCount: 6,
        mode: 'drag',
        timerSeconds: 240,
        local: false,
        opponentName: undefined,
      });
    });
  });

  it('configures the form scroll view for keyboard insets and handled taps', async () => {
    const { getByTestId } = await render(
      <CreateForm isSubmitting={false} onCreate={jest.fn()} />,
    );
    expect(getByTestId('create.scroll').props.keyboardShouldPersistTaps).toBe(
      'handled',
    );
    expect(
      getByTestId('create.scroll').props.automaticallyAdjustKeyboardInsets,
    ).toBe(true);
  });

  it('forces local games to two players and validates an opponent name', async () => {
    const user = userEvent.setup();
    const onCreate = jest.fn().mockResolvedValue(undefined);
    const { getByTestId, getByText, queryByText } = await render(
      <CreateForm isSubmitting={false} onCreate={onCreate} />,
    );

    await user.press(getByTestId('create.players.4'));
    await user.press(getByTestId('create.local.toggle'));

    expect(
      getByTestId('create.players.2').props.accessibilityState,
    ).toMatchObject({ selected: true });

    await user.press(getByTestId('create.submit'));

    expect(onCreate).not.toHaveBeenCalled();
    expect(getByText('Enter an opponent name.')).toBeTruthy();

    await user.type(getByTestId('create.local.opponentName'), 'Sarah');
    await user.press(getByTestId('create.submit'));

    await waitFor(() => {
      expect(onCreate).toHaveBeenCalledWith({
        playerCount: 2,
        mode: 'tap',
        timerSeconds: null,
        local: true,
        opponentName: 'Sarah',
      });
    });
    expect(queryByText('Enter an opponent name.')).toBeNull();
  });

  it('validates and starts pass and play from the opponent keyboard', async () => {
    const onCreate = jest.fn().mockResolvedValue(undefined);
    const { getByLabelText, getByText } = await render(
      <CreateForm isSubmitting={false} onCreate={onCreate} />,
    );
    await fireEvent.press(getByLabelText('Pass and play on this device'));
    const field = getByLabelText('Opponent name');
    await fireEvent(field, 'submitEditing');
    expect(getByText('Enter an opponent name.')).toBeTruthy();
    expect(onCreate).not.toHaveBeenCalled();

    await fireEvent.changeText(field, '  Jo  ');
    await fireEvent(field, 'submitEditing');
    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({ local: true, opponentName: 'Jo' }),
    );
  });

  it('rejects local opponent names longer than forty characters', async () => {
    const user = userEvent.setup();
    const onCreate = jest.fn().mockResolvedValue(undefined);
    const { getByTestId, getByText } = await render(
      <CreateForm isSubmitting={false} onCreate={onCreate} />,
    );

    await user.press(getByTestId('create.local.toggle'));
    await user.type(getByTestId('create.local.opponentName'), 'a'.repeat(41));
    await user.press(getByTestId('create.submit'));

    expect(onCreate).not.toHaveBeenCalled();
    expect(
      getByText('Opponent name must be 40 characters or fewer.'),
    ).toBeTruthy();
  });
});
