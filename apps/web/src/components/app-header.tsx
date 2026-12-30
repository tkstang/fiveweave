import * as stylex from '@stylexjs/stylex';
import Link from 'next/link';
import type { ReactNode } from 'react';

import {
  color,
  fontFamily,
  fontSize,
  fontWeight,
  space,
} from '@/styles/tokens.stylex.ts';

import { ThemeToggle } from './theme/theme-toggle.tsx';

export interface AppHeaderProps {
  /** Right-aligned slot — typically an avatar or auth control. */
  right?: ReactNode;
  /** Where the logo links (default dashboard). */
  homeHref?: string;
}

const styles = stylex.create({
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: space.sm,
    minHeight: '56px',
    backgroundColor: color.slate,
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: color.feltLine,
    paddingInline: {
      default: space.md,
      '@media (min-width: 640px)': space.xl,
    },
    paddingBlock: space.sm,
    color: color.textOnDark,
  },
  brand: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: space.xs,
    minHeight: '40px',
    fontFamily: fontFamily.display,
    fontSize: {
      default: fontSize.lg,
      '@media (min-width: 640px)': '1.375rem',
    },
    fontWeight: fontWeight.regular,
    letterSpacing: '-0.02em',
    color: color.textOnDark,
    textDecorationLine: 'none',
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineWidth: { default: '0', ':focus-visible': '2px' },
    outlineColor: color.textOnDark,
    outlineOffset: '2px',
  },
  suit: { color: color.gold },
  cluster: {
    marginInlineStart: 'auto',
    display: 'flex',
    alignItems: 'center',
    gap: {
      default: space.sm,
      '@media (min-width: 640px)': space.md,
    },
  },
});

/** Felt header shared across shell screens. */
export function AppHeader({ right, homeHref = '/dashboard' }: AppHeaderProps) {
  return (
    <header {...stylex.props(styles.header)}>
      <Link href={homeHref} {...stylex.props(styles.brand)}>
        <span aria-hidden="true" {...stylex.props(styles.suit)}>
          {'\u2660\uFE0E'}
        </span>
        Fiveweave
      </Link>
      <div {...stylex.props(styles.cluster)}>
        <ThemeToggle />
        {right}
      </div>
    </header>
  );
}
