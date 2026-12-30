import { cardCredits, trademarkNotice } from '@sequence/client-state';
import * as stylex from '@stylexjs/stylex';
import Image from 'next/image';

import { AppHeader } from '@/components/app-header.tsx';
import {
  color,
  fontFamily,
  fontSize,
  fontWeight,
  lineHeight,
  radius,
  shadow,
  space,
} from '@/styles/tokens.stylex.ts';

export const metadata = { title: 'Credits · Fiveweave' };

export default function CreditsPage() {
  return (
    <>
      <AppHeader homeHref="/" />
      <main {...stylex.props(styles.page)}>
        <h1 {...stylex.props(styles.title)}>Credits</h1>
        <section {...stylex.props(styles.section)}>
          <div {...stylex.props(styles.intro)}>
            <div>
              <h2 {...stylex.props(styles.heading)}>{cardCredits.title}</h2>
              <p>{cardCredits.copyright}</p>
            </div>
            <div aria-hidden="true" {...stylex.props(styles.cards)}>
              <Image
                width={46}
                height={64}
                unoptimized
                src="/cards/AS.svg"
                alt=""
                {...stylex.props(styles.face, styles.spade)}
              />
              <Image
                width={46}
                height={64}
                unoptimized
                src="/cards/QH.svg"
                alt=""
                {...stylex.props(styles.face, styles.heart)}
              />
            </div>
          </div>
          <p>{cardCredits.license}</p>
          <p>{cardCredits.changes}</p>
          <p {...stylex.props(styles.attribution)}>{cardCredits.attribution}</p>
          <a
            href="https://github.com/tkstang/fiveweave/tree/main/apps/web/public/cards"
            {...stylex.props(styles.link)}
          >
            {cardCredits.source}
          </a>
        </section>
        <section {...stylex.props(styles.section)}>
          <h2 {...stylex.props(styles.heading)}>License texts</h2>
          {/* oxlint-disable-next-line next/no-html-link-for-pages -- Plain text file, outside the Next router. */}
          <a href="/cards/lgpl-3.0.txt" {...stylex.props(styles.link)}>
            {cardCredits.lgpl}
          </a>
          {/* oxlint-disable-next-line next/no-html-link-for-pages -- Plain text file, outside the Next router. */}
          <a href="/cards/gpl-3.0.txt" {...stylex.props(styles.link)}>
            {cardCredits.gpl}
          </a>
        </section>
        <p {...stylex.props(styles.notice)}>{trademarkNotice}</p>
      </main>
    </>
  );
}

const styles = stylex.create({
  page: {
    marginInline: 'auto',
    maxWidth: '43rem',
    paddingInline: space.xl,
    paddingBlock: {
      default: space.xxl,
      '@media (min-width: 640px)': space.huge,
    },
    display: 'flex',
    flexDirection: 'column',
    gap: space.xxl,
    lineHeight: lineHeight.normal,
  },
  title: {
    fontFamily: fontFamily.display,
    fontSize: fontSize.xxl,
    fontWeight: fontWeight.regular,
    letterSpacing: '-0.02em',
    lineHeight: lineHeight.tight,
  },
  section: {
    borderTopWidth: '1px',
    borderTopStyle: 'solid',
    borderTopColor: color.borderStrong,
    paddingTop: space.xl,
    display: 'flex',
    flexDirection: 'column',
    gap: space.md,
  },
  heading: { fontSize: fontSize.lg, lineHeight: lineHeight.snug },
  intro: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  cards: { display: 'flex', paddingBlock: space.sm, paddingInline: space.md },
  face: {
    borderRadius: radius.sm,
    boxShadow: shadow.sm,
    backgroundColor: color.textOnDark,
  },
  spade: { transform: 'rotate(-12deg)' },
  heart: { marginInlineStart: '-20px', transform: 'rotate(10deg)' },
  link: {
    alignSelf: 'flex-start',
    color: color.accent,
    fontWeight: fontWeight.semibold,
    textDecorationLine: 'underline',
    textUnderlineOffset: '3px',
    outlineOffset: '4px',
  },
  attribution: {
    whiteSpace: 'pre-line',
    overflowWrap: 'anywhere',
    fontSize: fontSize.sm,
  },
  notice: { color: color.text, fontSize: fontSize.sm },
});
