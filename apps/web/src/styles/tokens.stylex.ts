/**
 * Generated from @sequence/design-tokens.
 *
 * Do not edit token values here. Run:
 * pnpm --filter @sequence/design-tokens generate:web-stylex
 */

import * as stylex from '@stylexjs/stylex';

const DARK = '@media (prefers-color-scheme: dark)';

export const color = stylex.defineVars({
  scheme: { default: 'light', [DARK]: 'dark' },
  boardFelt: { default: '#123e34', [DARK]: '#123e34' },
  boardPaper: { default: '#fffbef', [DARK]: '#fffbef' },
  boardInk: { default: '#182d29', [DARK]: '#182d29' },
  boardRed: { default: '#ad272c', [DARK]: '#ad272c' },
  boardGold: { default: '#ffda86', [DARK]: '#ffda86' },
  bg: { default: '#f6efdf', [DARK]: '#0c2a23' },
  surface: { default: '#fffbf1', [DARK]: '#123a30' },
  surfaceRaised: { default: '#fffdf8', [DARK]: '#184638' },
  surfaceSunken: { default: '#ebe1ca', [DARK]: '#082019' },
  slate: { default: '#123e34', [DARK]: '#082019' },
  slateSoft: { default: '#1f5546', [DARK]: '#1a4d3f' },
  felt: { default: '#226451', [DARK]: '#226451' },
  feltDark: { default: '#123e34', [DARK]: '#123e34' },
  feltMuted: { default: '#c8dfcd', [DARK]: '#c8dfcd' },
  feltLine: {
    default: 'rgba(241,220,182,0.35)',
    [DARK]: 'rgba(241,220,182,0.35)',
  },
  gold: { default: '#ffda86', [DARK]: '#ffda86' },
  goldHover: { default: '#f2c768', [DARK]: '#f2c768' },
  text: { default: '#1c352d', [DARK]: '#fff6e2' },
  textMuted: {
    default: 'rgba(28,53,45,0.8)',
    [DARK]: 'rgba(255,246,226,0.76)',
  },
  textFaint: {
    default: 'rgba(28,53,45,0.72)',
    [DARK]: 'rgba(255,246,226,0.66)',
  },
  textOnDark: { default: '#fff6e2', [DARK]: '#fff6e2' },
  border: { default: 'rgba(28,53,45,0.18)', [DARK]: 'rgba(241,220,182,0.2)' },
  borderStrong: {
    default: 'rgba(28,53,45,0.55)',
    [DARK]: 'rgba(255,246,226,0.42)',
  },
  accent: { default: '#1c6049', [DARK]: '#ffda86' },
  accentHover: { default: '#123e34', [DARK]: '#f2c768' },
  accentText: { default: '#fff6e2', [DARK]: '#08201a' },
  danger: { default: '#b03a32', [DARK]: '#ee9389' },
  dangerHover: { default: '#8f2c26', [DARK]: '#f09b92' },
  dangerText: { default: '#fff8ec', [DARK]: '#1f0b09' },
  hoverWash: {
    default: 'rgba(28,53,45,0.07)',
    [DARK]: 'rgba(255,246,226,0.09)',
  },
  teamBlue: { default: '#3a6ea5', [DARK]: '#5b8fc4' },
  teamGreen: { default: '#2e9e5b', [DARK]: '#3bb96e' },
  teamRed: { default: '#c0453c', [DARK]: '#d75a51' },
  chipBlue: { default: '#317ae5', [DARK]: '#317ae5' },
  chipGreen: { default: '#079762', [DARK]: '#079762' },
  chipRed: { default: '#cf4237', [DARK]: '#cf4237' },
  frozenBg: { default: '#f7e2b0', [DARK]: '#4a3a12' },
  frozenFg: { default: '#744d00', [DARK]: '#ffda86' },
  savedBg: { default: '#d6e6d9', [DARK]: '#1f5546' },
  savedFg: { default: '#1c5542', [DARK]: '#cfe6d5' },
  neutralBadgeBg: {
    default: 'rgba(28,53,45,0.10)',
    [DARK]: 'rgba(255,246,226,0.14)',
  },
  focusRing: { default: '#123e34', [DARK]: '#ffda86' },
  overlay: { default: 'rgba(4,30,22,0.6)', [DARK]: 'rgba(2,14,10,0.7)' },
  highlight: { default: '#2563eb', [DARK]: '#3b82f6' },
});

export const space = stylex.defineVars({
  none: '0',
  xxs: '2px',
  xs: '4px',
  sm: '8px',
  md: '12px',
  lg: '16px',
  xl: '20px',
  xxl: '24px',
  xxxl: '32px',
  huge: '48px',
});

export const radius = stylex.defineVars({
  sm: '6px',
  md: '8px',
  lg: '12px',
  xl: '16px',
  pill: '999px',
  round: '50%',
});

export const shadow = stylex.defineVars({
  sm: {
    default: '0 1px 2px rgba(0,0,0,0.06)',
    [DARK]: '0 1px 2px rgba(0,0,0,0.45)',
  },
  md: {
    default: '0 4px 12px rgba(0,0,0,0.10)',
    [DARK]: '0 4px 14px rgba(0,0,0,0.50)',
  },
  lg: {
    default: '0 12px 32px rgba(0,0,0,0.16)',
    [DARK]: '0 14px 36px rgba(0,0,0,0.60)',
  },
});

export const fontFamily = stylex.defineVars({
  display: 'Georgia, "Times New Roman", serif',
  sans: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  mono: 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace',
});

export const fontSize = stylex.defineVars({
  xs: '0.75rem',
  sm: '0.875rem',
  md: '1rem',
  lg: '1.125rem',
  xl: '1.5rem',
  xxl: '2rem',
});

export const fontWeight = stylex.defineVars({
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
  black: '800',
});

export const lineHeight = stylex.defineVars({
  tight: '1.15',
  snug: '1.3',
  normal: '1.5',
});

export const zIndex = stylex.defineVars({
  base: '0',
  raised: '10',
  sticky: '100',
  overlay: '1000',
  toast: '2000',
});
