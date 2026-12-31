import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { ActiveGameControls } from './ActiveGameControls.tsx';

describe('<ActiveGameControls>', () => {
  it('asks for confirmation before saving and exiting', async () => {
    const onSaveAndExit = vi.fn();
    render(
      <ActiveGameControls
        isSaving={false}
        isConceding={false}
        onRotate={vi.fn()}
        onSaveAndExit={onSaveAndExit}
        onConcede={vi.fn()}
      />,
    );

    await userEvent.click(
      screen.getByRole('button', { name: /save and exit/i }),
    );
    expect(onSaveAndExit).not.toHaveBeenCalled();

    await userEvent.click(
      screen.getByRole('button', { name: /confirm save/i }),
    );
    expect(onSaveAndExit).toHaveBeenCalledTimes(1);
  });

  it('asks for confirmation before conceding', async () => {
    const onConcede = vi.fn();
    render(
      <ActiveGameControls
        isSaving={false}
        isConceding={false}
        onRotate={vi.fn()}
        onSaveAndExit={vi.fn()}
        onConcede={onConcede}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: /concede/i }));
    expect(onConcede).not.toHaveBeenCalled();

    await userEvent.click(
      screen.getByRole('button', { name: /confirm concede/i }),
    );
    expect(onConcede).toHaveBeenCalledTimes(1);
  });

  it('keeps both controls reachable while a lifecycle mutation is pending', () => {
    render(
      <ActiveGameControls
        isSaving
        isConceding={false}
        onRotate={vi.fn()}
        onSaveAndExit={vi.fn()}
        onConcede={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: /saving game/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /concede/i })).toBeEnabled();
  });

  it('keeps keyboard focus on the controls when a choice is cancelled', async () => {
    const user = userEvent.setup();
    render(<ActiveGameControls onRotate={vi.fn()} />);
    expect(document.body).toHaveFocus();

    await user.click(screen.getByRole('button', { name: 'Concede' }));
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Concede' })).toHaveFocus();
  });

  it('drops an open confirmation when the turn changes', async () => {
    const { rerender } = render(
      <ActiveGameControls turnSeat={0} onRotate={vi.fn()} />,
    );
    await userEvent.click(
      screen.getByRole('button', { name: /save and exit/i }),
    );
    rerender(<ActiveGameControls turnSeat={1} onRotate={vi.fn()} />);

    expect(screen.queryByRole('button', { name: /confirm save/i })).toBeNull();
    expect(
      screen.getByRole('button', { name: /save and exit/i }),
    ).toHaveFocus();
  });

  it('offers only the board view between shared turns', async () => {
    const onRotate = vi.fn();
    render(<ActiveGameControls viewOnly onRotate={onRotate} />);

    expect(screen.getAllByRole('button')).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Rotate board' }));
    expect(onRotate).toHaveBeenCalledTimes(1);
  });
});
