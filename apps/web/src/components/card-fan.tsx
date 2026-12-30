import * as stylex from '@stylexjs/stylex';
import Image from 'next/image';

import { color, radius, shadow } from '@/styles/tokens.stylex.ts';

const CARDS = ['9C', 'QH', 'AS', 'KD', '5S'] as const;

const styles = stylex.create({
  // Sizes below are in `em`, so the whole fan scales from this font size.
  fan: {
    position: 'relative',
    display: 'flex',
    justifyContent: 'center',
    width: '100%',
    maxWidth: '26em',
    height: '8.6em',
    marginInline: 'auto',
    paddingBlockStart: '0.6em',
    overflow: 'hidden',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: color.feltLine,
  },
  compact: { fontSize: '10px' },
  regular: {
    fontSize: {
      default: 'clamp(10px, 3.2vw, 12px)',
      '@media (min-width: 640px)': '15px',
    },
  },
  large: {
    fontSize: {
      default: 'clamp(11px, 3.4vw, 13px)',
      '@media (min-width: 640px)': '16px',
      '@media (min-width: 1100px)': '19px',
    },
  },
  card: {
    // Keep the upright ace above the tilted queen in the fan.
    position: 'relative',
    flexShrink: 0,
    width: '6.2em',
    height: '8.65em',
    marginInline: '-1.3em',
    borderRadius: '0.35em',
    backgroundColor: '#ffffff',
    boxShadow: shadow.md,
  },
  farLeft: { transform: 'translateY(1.5em) rotate(-26deg)' },
  left: { transform: 'translateY(0.4em) rotate(-13deg)' },
  center: { transform: 'none' },
  right: { transform: 'translateY(0.4em) rotate(13deg)' },
  farRight: { transform: 'translateY(1.5em) rotate(26deg)' },
  chip: {
    position: 'absolute',
    top: '5.3em',
    width: '2.4em',
    height: '2.4em',
    borderRadius: radius.round,
    boxShadow: shadow.md,
    outlineWidth: '1px',
    outlineStyle: 'dashed',
    outlineColor: 'rgba(255,246,226,0.75)',
    outlineOffset: '-0.45em',
  },
  chipBlue: { backgroundColor: color.teamBlue, insetInlineStart: '62%' },
  chipGreen: { backgroundColor: color.teamGreen, insetInlineStart: '26%' },
});

const TILT = [
  styles.farLeft,
  styles.left,
  styles.center,
  styles.right,
  styles.farRight,
];

/** Decorative hand of cards and two chips, for the shared felt surfaces. */
export function CardFan({
  size = 'regular',
}: {
  size?: 'compact' | 'regular' | 'large';
}) {
  return (
    <div aria-hidden="true" {...stylex.props(styles.fan, styles[size])}>
      {CARDS.map((card, index) => (
        <Image
          key={card}
          width={99}
          height={138}
          unoptimized
          loading="eager"
          src={`/cards/${card}.svg`}
          alt=""
          {...stylex.props(styles.card, TILT[index])}
        />
      ))}
      <span {...stylex.props(styles.chip, styles.chipGreen)} />
      <span {...stylex.props(styles.chip, styles.chipBlue)} />
    </div>
  );
}
