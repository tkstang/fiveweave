import Svg, { Circle, Path } from 'react-native-svg';

export type GameIconName =
  | 'spade'
  | 'settings'
  | 'exit'
  | 'rotate'
  | 'flag'
  | 'star'
  | 'check';

const FILLED: Partial<Record<GameIconName, string>> = {
  spade:
    'M12 2C9 6 3 9 3 14a4.5 4.5 0 0 0 7.6 3.2C10.4 19.4 9.6 21 8 22h8c-1.6-1-2.4-2.6-2.6-4.8A4.5 4.5 0 0 0 21 14c0-5-6-8-9-12z',
  star: 'M12 2.5l2.9 6.2 6.8.8-5 4.6 1.3 6.7-6-3.3-6 3.3 1.3-6.7-5-4.6 6.8-.8z',
};

const LINES: Partial<Record<GameIconName, string>> = {
  settings:
    'M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1',
  exit: 'M9 4h8a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H9M13 12H3m0 0 4-4m-4 4 4 4',
  rotate:
    'M20 11A8 8 0 0 0 6.3 6.3L4 8.5M4 4v4.5h4.5M4 13a8 8 0 0 0 13.7 4.7l2.3-2.2M20 20v-4.5h-4.5',
  flag: 'M5 21V4c5-3 9 3 14 0v10c-5 3-9-3-14 0',
  check: 'm5 12 5 5 9-10',
};

/** Decorative line icons for the game table. */
export function GameIcon({
  color,
  name,
  size = 20,
}: {
  color: string;
  name: GameIconName;
  size?: number;
}) {
  const filled = FILLED[name];
  return (
    <Svg
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      height={size}
      viewBox="0 0 24 24"
      width={size}
    >
      {filled ? (
        <Path d={filled} fill={color} />
      ) : (
        <Path
          d={LINES[name]}
          fill="none"
          stroke={color}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.6}
        />
      )}
      {name === 'settings'
        ? [6.5, 2.4].map((radius) => (
            <Circle
              cx={12}
              cy={12}
              fill="none"
              key={radius}
              r={radius}
              stroke={color}
              strokeWidth={1.6}
            />
          ))
        : null}
    </Svg>
  );
}
