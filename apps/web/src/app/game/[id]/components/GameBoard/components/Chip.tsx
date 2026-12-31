import type { Team } from '@sequence/game-logic';
import * as stylex from '@stylexjs/stylex';

import { color, radius } from '@/styles/tokens.stylex.ts';

// The table uses brighter chips than the team colors on cream surfaces, so
// they stay distinct on felt and over a playing card in both themes.
const CHIP_COLOR: Record<Team, string> = {
  1: '#317ae5',
  2: '#079762',
  3: '#cf4237',
};

const styles = stylex.create({
  disc: {
    display: 'block',
    flexShrink: 0,
    aspectRatio: '1 / 1',
    borderRadius: radius.round,
    boxShadow:
      '0 1px 3px rgba(4,19,24,0.55), inset 0 0 0 1px rgba(255,255,255,0.38), inset 0 -2px 2px rgba(0,0,0,0.16)',
  },
  sized: (size: string) => ({ width: size }),
  tint: (background: string) => ({ backgroundColor: background }),
  onBoard: {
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
    boxShadow: `0 0 0 2px ${color.boardGold}, 0 1px 3px rgba(4,19,24,0.55)`,
  },
});

/** Teams differ by mark as well as color; locked chips swap dashes for gold. */
function ChipMarks({ team, locked }: { team: Team; locked: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 40 40" style={{ display: 'block' }}>
      <circle
        cx="20"
        cy="20"
        r="15.5"
        fill="none"
        stroke={locked ? '#ffda86' : 'rgba(255,255,255,0.72)'}
        strokeWidth={locked ? 3 : 1.6}
        strokeDasharray={locked ? undefined : '3.1 3'}
      />
      {team === 1 ? <circle cx="20" cy="20" r="6.2" fill="#fff" /> : null}
      {team === 2 ? <path d="M20 12.6l7.8 13.6H12.2z" fill="#fff" /> : null}
      {team === 3 ? <path d="M20 12l8 8-8 8-8-8z" fill="#fff" /> : null}
    </svg>
  );
}

/** A team chip beside text, sized by any CSS length. */
export function TeamChip({ team, size }: { team: Team; size: string }) {
  return (
    <span
      aria-hidden
      {...stylex.props(
        styles.disc,
        styles.sized(size),
        styles.tint(CHIP_COLOR[team]),
      )}
    >
      <ChipMarks team={team} locked={false} />
    </span>
  );
}

export interface ChipProps {
  team: Team;
  locked?: boolean;
  winning?: boolean;
  /** Sit lower in the cell so the rank and suit above stay readable. */
  belowIndex?: boolean;
}

export function Chip({
  team,
  locked = false,
  winning = false,
  belowIndex = false,
}: ChipProps) {
  return (
    <span
      aria-label={`Team ${team} chip${locked ? ' locked' : ''}`}
      {...stylex.props(
        styles.disc,
        styles.onBoard,
        belowIndex && styles.belowIndex,
        styles.tint(CHIP_COLOR[team]),
        winning && styles.winning,
      )}
    >
      <ChipMarks team={team} locked={locked} />
    </span>
  );
}
