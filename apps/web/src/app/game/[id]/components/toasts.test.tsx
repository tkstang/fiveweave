import { ruleViolationMessage } from '@sequence/client-state';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import {
  ConnectionBanner,
  ToastConfirmation,
  ToastViewport,
  useToastQueue,
} from './toasts.tsx';

function Notifications() {
  const queue = useToastQueue();
  return (
    <>
      <button
        type="button"
        onClick={() => queue.pushToast({ tone: 'error', title: 'Save failed' })}
      >
        Fail
      </button>
      <button
        type="button"
        onClick={() =>
          queue.pushToast({
            tone: 'error',
            title: 'Save failed',
            detail: 'Offline',
          })
        }
      >
        Offline failure
      </button>
      <button
        type="button"
        onClick={() =>
          queue.pushToast({ tone: 'success', title: 'Move played' })
        }
      >
        Play
      </button>
      {queue.success ? (
        <ToastConfirmation
          toast={queue.success}
          onDismiss={queue.dismissToast}
        />
      ) : null}
      <ToastViewport {...queue} onDismiss={queue.dismissToast} />
    </>
  );
}

describe('game toasts', () => {
  it('maps typed rule violations into player-facing messages', () => {
    expect(
      ruleViolationMessage({
        data: { ruleViolation: { code: 'chip-locked' } },
      }),
    ).toBe('That chip is locked in a line of five.');
    expect(ruleViolationMessage({ data: { code: 'CONFLICT' } })).toBe(
      'Game changed. Try again.',
    );
  });

  it('replaces repeated errors but keeps distinct errors until dismissed', async () => {
    const user = userEvent.setup();
    render(<Notifications />);
    for (let i = 1; i <= 4; i++) {
      await user.click(screen.getByText('Fail'));
    }
    await user.click(screen.getByText('Offline failure'));
    await user.click(screen.getByText('Play'));
    expect(
      screen.getByRole('button', {
        name: 'Dismiss notification: Save failed. Offline',
      }),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Dismiss notification: Move played' }),
    );
    expect(screen.queryByText('Move played')).toBeNull();
    expect(
      screen.getAllByRole('button', {
        name: /Dismiss notification: Save failed/,
      })[0],
    ).toHaveAccessibleName('Dismiss notification: Save failed. Offline');
    await waitFor(() =>
      expect(
        screen.getAllByText('Save failed', { selector: 'p' }),
      ).toHaveLength(2),
    );
    await user.click(
      screen.getByRole('button', { name: 'Dismiss notification: Save failed' }),
    );
    await waitFor(() =>
      expect(
        screen.getAllByText('Save failed', { selector: 'p' }),
      ).toHaveLength(1),
    );
    expect(screen.getByText('Offline', { selector: 'p' })).toBeVisible();
  });

  it('announces confirmations without their buttons and clears dismissed announcements', async () => {
    const user = userEvent.setup();
    const { container } = render(<Notifications />);
    const live = container.querySelector<HTMLElement>('[aria-live="polite"]')!;
    await user.click(screen.getByText('Play'));
    expect(live).toHaveTextContent('Move played');
    expect(within(live).queryByRole('button')).toBeNull();
    await user.click(
      screen.getByRole('button', { name: /dismiss notification/i }),
    );
    expect(live).not.toHaveTextContent('Move played');
  });

  it('keeps the latest confirmation on its own timer when an error arrives', () => {
    vi.useFakeTimers();
    try {
      const { container } = render(<Notifications />);
      fireEvent.click(screen.getByText('Play'));
      act(() => {
        vi.advanceTimersByTime(3000);
      });
      fireEvent.click(screen.getByText('Play'));
      const live = container.querySelector('[aria-live="polite"]')!;
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      fireEvent.click(screen.getByText('Fail'));
      expect(live).toHaveTextContent('Move played');
      expect(live).toHaveTextContent('Save failed');
      act(() => {
        vi.advanceTimersByTime(3000);
      });
      expect(live).not.toHaveTextContent('Move played');
      expect(live).toHaveTextContent('Save failed');
    } finally {
      vi.useRealTimers();
    }
  });

  it('renders dismissible toast messages', async () => {
    const onDismiss = vi.fn();
    render(
      <ToastViewport
        toasts={[
          {
            id: 't1',
            tone: 'error',
            title: 'Move blocked',
            detail: 'That space is already occupied.',
          },
        ]}
        onDismiss={onDismiss}
      />,
    );

    expect(screen.getByText('Move blocked')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: /dismiss notification/i }),
    );
    expect(onDismiss).toHaveBeenCalledWith('t1');
  });

  it('renders reconnecting banner copy', () => {
    const { rerender } = render(<ConnectionBanner state="reconnecting" />);
    expect(screen.getByText('Reconnecting...')).toBeInTheDocument();

    rerender(<ConnectionBanner state="live" />);
    expect(screen.queryByText('Reconnecting...')).not.toBeInTheDocument();
  });
});
