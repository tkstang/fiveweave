import { trademarkNotice } from '@sequence/client-state';
import * as stylex from '@stylexjs/stylex';
import Link from 'next/link';

import { AppHeader } from '@/components/app-header.tsx';
import { buttonProps } from '@/components/button.tsx';
import { CardFan } from '@/components/card-fan.tsx';
import { Card } from '@/components/card.tsx';
import {
  color,
  fontFamily,
  fontSize,
  fontWeight,
  lineHeight,
  radius,
  space,
} from '@/styles/tokens.stylex.ts';

/**
 * Landing page (p05-t04, FR15). Server-rendered marketing: hero, how-it-works,
 * and a CTA into signup. No client interactivity — it's the public front door.
 */
const steps: { title: string; body: string }[] = [
  {
    title: 'Create or join',
    body: 'Sign in to start a game. Share your link so friends can join as guests.',
  },
  {
    title: 'Match a card',
    body: 'Play a card from your hand and put a chip on a matching space. The four corners count for every team.',
  },
  {
    title: 'Lock a line',
    body: 'Make a line of five across, down or diagonally. With two teams, the first to two lines wins. With three teams, one line wins.',
  },
];

const styles = stylex.create({
  page: {
    display: 'flex',
    minHeight: '100vh',
    flexDirection: 'column',
    backgroundColor: color.bg,
    color: color.text,
  },
  headerLink: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: color.textOnDark,
    textDecorationLine: { default: 'none', ':hover': 'underline' },
    textUnderlineOffset: '2px',
    transitionProperty: 'text-decoration-color',
    transitionDuration: '140ms',
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineWidth: { default: '0', ':focus-visible': '2px' },
    outlineColor: color.textOnDark,
    outlineOffset: '2px',
  },
  main: {
    display: 'flex',
    flexGrow: 1,
    flexDirection: 'column',
  },
  hero: {
    display: 'grid',
    justifyContent: 'center',
    justifyItems: 'center',
    alignContent: 'center',
    columnGap: space.huge,
    rowGap: space.xxl,
    gridTemplateColumns: {
      default: 'minmax(0, 36rem)',
      '@media (min-width: 900px)': 'minmax(0, 30rem) minmax(0, 31rem)',
    },
    paddingInline: space.xxl,
    paddingBlock: {
      default: space.xxxl,
      '@media (min-width: 640px)': '72px',
    },
    textAlign: { default: 'center', '@media (min-width: 900px)': 'start' },
    backgroundColor: color.feltDark,
    backgroundImage: `radial-gradient(ellipse at 50% 34%, ${color.felt}, ${color.feltDark} 76%)`,
    color: color.textOnDark,
  },
  // Above the headline on small screens, beside it on wide ones.
  heroFan: {
    width: '100%',
    alignSelf: 'center',
    gridColumn: { default: 'auto', '@media (min-width: 900px)': '2' },
    gridRow: { default: 'auto', '@media (min-width: 900px)': '1 / span 3' },
  },
  heroCopy: {
    justifySelf: { default: 'center', '@media (min-width: 900px)': 'start' },
  },
  heroTitle: {
    fontFamily: fontFamily.display,
    fontSize: {
      default: '2.25rem',
      '@media (min-width: 640px)': '3.25rem',
    },
    fontStyle: 'italic',
    fontWeight: fontWeight.regular,
    lineHeight: 1.05,
    letterSpacing: '-0.035em',
    textWrap: 'balance',
  },
  heroLede: {
    maxWidth: '32rem',
    fontSize: {
      default: fontSize.md,
      '@media (min-width: 640px)': fontSize.lg,
    },
    lineHeight: lineHeight.normal,
    color: color.feltMuted,
  },
  ctaRow: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: {
      default: 'center',
      '@media (min-width: 900px)': 'flex-start',
    },
    gap: space.md,
  },
  howSection: {
    marginInline: 'auto',
    width: '100%',
    maxWidth: '56rem',
    paddingInline: space.xxl,
    paddingBlock: '64px',
  },
  howTitle: {
    marginBlockEnd: space.xxxl,
    textAlign: 'center',
    fontFamily: fontFamily.display,
    fontSize: fontSize.xxl,
    fontWeight: fontWeight.regular,
    letterSpacing: '-0.02em',
  },
  stepGrid: {
    display: 'grid',
    gap: space.lg,
    gridTemplateColumns: {
      default: '1fr',
      '@media (min-width: 640px)': 'repeat(3, minmax(0, 1fr))',
    },
  },
  stepCard: {
    height: '100%',
  },
  stepBadge: {
    display: 'inline-flex',
    height: '36px',
    width: '36px',
    alignItems: 'center',
    justifyContent: 'center',
    marginBlockEnd: space.md,
    borderRadius: radius.round,
    backgroundColor: color.feltDark,
    color: color.gold,
    fontFamily: fontFamily.display,
    fontSize: fontSize.lg,
  },
  stepTitle: {
    marginBlockEnd: space.xs,
    fontFamily: fontFamily.display,
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
  },
  stepBody: {
    fontSize: fontSize.sm,
    lineHeight: lineHeight.normal,
    color: color.textMuted,
  },
  ctaSection: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: space.lg,
    paddingInline: space.xxl,
    paddingBlock: space.huge,
    textAlign: 'center',
    backgroundColor: color.feltDark,
    backgroundImage: `radial-gradient(ellipse at 50% 50%, ${color.felt}, ${color.feltDark} 76%)`,
    color: color.textOnDark,
  },
  ctaSectionTitle: {
    fontFamily: fontFamily.display,
    fontSize: fontSize.xxl,
    fontStyle: 'italic',
    fontWeight: fontWeight.regular,
    letterSpacing: '-0.02em',
  },
  footer: {
    paddingInline: space.xxl,
    paddingBlock: space.xxl,
    textAlign: 'center',
    fontSize: fontSize.xs,
    lineHeight: lineHeight.normal,
    backgroundColor: color.slate,
    color: color.textOnDark,
  },
});

export default function HomePage() {
  return (
    <div {...stylex.props(styles.page)}>
      <AppHeader
        homeHref="/"
        right={
          <Link href="/login" {...stylex.props(styles.headerLink)}>
            Log in
          </Link>
        }
      />

      <main {...stylex.props(styles.main)}>
        <section {...stylex.props(styles.hero)}>
          <div {...stylex.props(styles.heroFan)}>
            <CardFan size="large" />
          </div>
          <h1 {...stylex.props(styles.heroCopy, styles.heroTitle)}>
            Play a card. Make a line of five.
          </h1>
          <p {...stylex.props(styles.heroCopy, styles.heroLede)}>
            Gather 2, 3, 4 or 6 players for Fiveweave online, or pass one device
            between two players.
          </p>
          <div {...stylex.props(styles.heroCopy, styles.ctaRow)}>
            <Link
              href="/signup"
              {...buttonProps({ variant: 'gold', size: 'lg' })}
            >
              Get started
            </Link>
            <Link
              href="/login"
              {...buttonProps({ variant: 'felt', size: 'lg' })}
            >
              I have an account
            </Link>
          </div>
        </section>

        <section {...stylex.props(styles.howSection)}>
          <h2 {...stylex.props(styles.howTitle)}>How it works</h2>
          <ol {...stylex.props(styles.stepGrid)}>
            {steps.map((step, i) => (
              <li key={step.title}>
                <Card {...stylex.props(styles.stepCard)}>
                  <span {...stylex.props(styles.stepBadge)}>{i + 1}</span>
                  <h3 {...stylex.props(styles.stepTitle)}>{step.title}</h3>
                  <p {...stylex.props(styles.stepBody)}>{step.body}</p>
                </Card>
              </li>
            ))}
          </ol>
        </section>

        <section {...stylex.props(styles.ctaSection)}>
          <h2 {...stylex.props(styles.ctaSectionTitle)}>Ready to play?</h2>
          <Link
            href="/signup"
            {...buttonProps({ variant: 'gold', size: 'lg' })}
          >
            Create your free account
          </Link>
        </section>
      </main>

      <footer {...stylex.props(styles.footer)}>
        <Link href="/credits" {...stylex.props(styles.headerLink)}>
          Credits
        </Link>
        <p>{trademarkNotice}</p>
      </footer>
    </div>
  );
}
