'use client';

import * as stylex from '@stylexjs/stylex';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/button.tsx';
import { color, fontSize, fontWeight, space } from '@/styles/tokens.stylex.ts';

import { GameIcon } from '../GameIcon.tsx';

type PendingAction = 'save' | 'concede' | null;

const SHORT = '@media (orientation: landscape) and (max-height: 500px)';

const styles = stylex.create({
  // A quiet row under the hand. The game screen turns it into a column with
  // `--tools-direction` when there is room beside the board.
  controls: {
    display: 'flex',
    flexDirection: 'var(--tools-direction, row)',
    width: '100%',
    minHeight: { default: '52px', [SHORT]: '45px' },
    justifyContent: 'space-between',
    alignItems: 'stretch',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: color.feltLine,
  },
  confirm: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(auto-fit, minmax(9rem, 1fr))',
      [SHORT]: 'minmax(0, 1fr) minmax(0, 1.8fr)',
    },
    alignItems: 'center',
    gap: space.sm,
    paddingBlockStart: '3px',
  },
  tool: {
    display: 'flex',
    minHeight: { default: '51px', [SHORT]: '44px' },
    minWidth: '44px',
    alignItems: 'center',
    justifyContent: 'var(--tools-align, center)',
    gap: { default: space.sm, [SHORT]: space.xs },
    paddingInline: { default: space.sm, [SHORT]: space.xs },
    borderBlockEndWidth: 'var(--tools-divider, 0px)',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: color.feltLine,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    whiteSpace: 'nowrap',
    color: { default: '#f7f1dd', ':hover': color.gold },
    opacity: { default: 1, ':disabled': 0.55 },
    cursor: { default: 'pointer', ':disabled': 'not-allowed' },
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineWidth: { default: '0', ':focus-visible': '2px' },
    outlineColor: color.gold,
    outlineOffset: '-2px',
  },
});

export interface ActiveGameControlsProps {
  /** Omit the save and concede actions, for example between shared turns. */
  viewOnly?: boolean;
  /** Whose turn it is. A change drops an open confirmation. */
  turnSeat?: number;
  isSaving?: boolean;
  isConceding?: boolean;
  onRotate: () => void;
  onSaveAndExit?: () => void;
  onConcede?: () => void;
}

export function ActiveGameControls({
  viewOnly = false,
  turnSeat,
  isSaving = false,
  isConceding = false,
  onRotate,
  onSaveAndExit,
  onConcede,
}: ActiveGameControlsProps) {
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  // Swapping buttons would drop keyboard focus, so move it with the choice.
  const [returnTo, setReturnTo] = useState<PendingAction>(null);
  const [askedInTurn, setAskedInTurn] = useState(turnSeat);
  const controls = useRef<HTMLElement>(null);
  const busy = isSaving || isConceding;

  // A question asked in one turn must not be answered in another, or by the
  // next player after a handoff.
  if (pendingAction && (viewOnly || askedInTurn !== turnSeat)) {
    setPendingAction(null);
  }

  useEffect(() => {
    const focused = document.activeElement;
    // A turn can close the question while focus is somewhere else.
    if (
      focused !== document.body &&
      focused !== null &&
      !controls.current?.contains(focused)
    ) {
      return;
    }
    controls.current
      ?.querySelector<HTMLButtonElement>('[data-take-focus="true"]')
      ?.focus({ preventScroll: true });
  }, [pendingAction]);

  function ask(action: 'save' | 'concede') {
    setPendingAction(action);
    setReturnTo(action);
    setAskedInTurn(turnSeat);
  }

  function confirm() {
    setPendingAction(null);
    if (pendingAction === 'save') onSaveAndExit?.();
    if (pendingAction === 'concede') onConcede?.();
  }

  if (pendingAction) {
    return (
      <section
        ref={controls}
        aria-label="Game controls"
        {...stylex.props(styles.controls, styles.confirm)}
      >
        <Button
          data-take-focus
          variant="felt"
          size="lg"
          onClick={() => setPendingAction(null)}
          disabled={busy}
        >
          Cancel
        </Button>
        <Button
          variant={pendingAction === 'save' ? 'gold' : 'feltDanger'}
          size="lg"
          onClick={confirm}
          disabled={busy}
        >
          {pendingAction === 'save' ? 'Confirm save' : 'Confirm concede'}
        </Button>
      </section>
    );
  }

  return (
    <section
      ref={controls}
      aria-label="Game controls"
      {...stylex.props(styles.controls)}
    >
      {viewOnly ? null : (
        <button
          type="button"
          data-take-focus={returnTo === 'save'}
          onClick={() => ask('save')}
          disabled={isSaving}
          aria-label={isSaving ? 'Saving game' : 'Save and exit'}
          {...stylex.props(styles.tool)}
        >
          <GameIcon name="exit" />
          {isSaving ? 'Saving...' : 'Save & exit'}
        </button>
      )}
      <button
        type="button"
        onClick={onRotate}
        aria-label="Rotate board"
        {...stylex.props(styles.tool)}
      >
        <GameIcon name="rotate" />
        Rotate
      </button>
      {viewOnly ? null : (
        <button
          type="button"
          data-take-focus={returnTo === 'concede'}
          onClick={() => ask('concede')}
          disabled={isConceding}
          {...stylex.props(styles.tool)}
        >
          <GameIcon name="flag" />
          {isConceding ? 'Conceding...' : 'Concede'}
        </button>
      )}
    </section>
  );
}
