import type { ReactNode } from 'react';

type GameIconName =
  | 'spade'
  | 'settings'
  | 'exit'
  | 'rotate'
  | 'flag'
  | 'star'
  | 'check';

const FILLED: Partial<Record<GameIconName, ReactNode>> = {
  spade: (
    <path d="M12 2C9 6 3 9 3 14a4.5 4.5 0 0 0 7.6 3.2C10.4 19.4 9.6 21 8 22h8c-1.6-1-2.4-2.6-2.6-4.8A4.5 4.5 0 0 0 21 14c0-5-6-8-9-12z" />
  ),
  star: (
    <path d="M12 2.5l2.9 6.2 6.8.8-5 4.6 1.3 6.7-6-3.3-6 3.3 1.3-6.7-5-4.6 6.8-.8z" />
  ),
};

const LINES: Partial<Record<GameIconName, ReactNode>> = {
  settings: (
    <>
      <circle cx="12" cy="12" r="6.5" />
      <circle cx="12" cy="12" r="2.4" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" />
    </>
  ),
  exit: (
    <path d="M9 4h8a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H9M13 12H3m0 0 4-4m-4 4 4 4" />
  ),
  rotate: (
    <path d="M20 11A8 8 0 0 0 6.3 6.3L4 8.5M4 4v4.5h4.5M4 13a8 8 0 0 0 13.7 4.7l2.3-2.2M20 20v-4.5h-4.5" />
  ),
  flag: <path d="M5 21V4c5-3 9 3 14 0v10c-5 3-9-3-14 0" />,
  check: <path d="m5 12 5 5 9-10" />,
};

export interface GameIconProps {
  name: GameIconName;
  /** Any CSS length. Defaults to the size of the text beside it. */
  size?: string;
}

/** Decorative line icons for the game table, drawn in the current text color. */
export function GameIcon({ name, size = '1.25em' }: GameIconProps) {
  const filled = FILLED[name];
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      width={size}
      height={size}
      style={{ display: 'block', flexShrink: 0 }}
      fill={filled ? 'currentColor' : 'none'}
      stroke={filled ? 'none' : 'currentColor'}
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {filled ?? LINES[name]}
    </svg>
  );
}
