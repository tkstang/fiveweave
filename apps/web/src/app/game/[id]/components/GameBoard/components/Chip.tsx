import type { Team } from '@sequence/game-logic';
import * as stylex from '@stylexjs/stylex';

import { TeamChip } from '@/components/team-chip.tsx';
import { color, radius } from '@/styles/tokens.stylex.ts';

const styles = stylex.create({
  onBoard: {
    borderRadius: radius.round,
    position: 'absolute',
    // Size by width so the chip stays round on a portrait cell.
    insetInlineStart: '50%',
    insetBlockStart: '50%',
    transform: 'translate(-50%, -50%)',
    width: '84%',
  },
  // Clear of the small rank and suit that stay visible in the large view.
  belowIndex: { insetBlockStart: '62%' },
  winning: {
    boxShadow: `0 0 0 2px ${color.boardGold}`,
  },
});

export interface ChipProps {
  descriptionId: string;
  team: Team;
  locked?: boolean;
  winning?: boolean;
  /** Sit lower in the cell so the rank and suit above stay readable. */
  belowIndex?: boolean;
}

export function Chip({
  descriptionId,
  team,
  locked = false,
  winning = false,
  belowIndex = false,
}: ChipProps) {
  const label = `Team ${team} chip${locked ? ' locked' : ''}`;
  return (
    <span
      aria-label={label}
      {...stylex.props(
        styles.onBoard,
        belowIndex && styles.belowIndex,
        winning && styles.winning,
      )}
    >
      <span id={descriptionId} hidden>
        {label}
      </span>
      <TeamChip team={team} locked={locked} size="100%" />
    </span>
  );
}
