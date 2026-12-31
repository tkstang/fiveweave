'use client';

import * as stylex from '@stylexjs/stylex';
import Image from 'next/image';
import { useId, useRef } from 'react';

import { Button } from '@/components/button.tsx';
import {
  color,
  fontFamily,
  fontSize,
  fontWeight,
  radius,
  space,
} from '@/styles/tokens.stylex.ts';

import { cardAssetPath } from '../GameBoard/GameBoard.utils.ts';
import { GameIcon } from '../GameIcon.tsx';

const styles = stylex.create({
  open: {
    display: 'grid',
    height: '44px',
    width: '44px',
    flexShrink: 0,
    placeItems: 'center',
    marginInlineEnd: '-10px',
    borderRadius: radius.md,
    color: '#ffedc3',
    backgroundColor: {
      default: 'transparent',
      ':hover': 'rgba(255,246,226,0.1)',
    },
    cursor: 'pointer',
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineWidth: { default: '0', ':focus-visible': '2px' },
    outlineColor: color.gold,
    outlineOffset: '-2px',
  },
  // A bottom sheet on a phone and a centered dialog on wider screens. Setting
  // `display` here would show the closed dialog.
  dialog: {
    width: '100%',
    maxWidth: { default: '100%', '@media (min-width: 640px)': '26rem' },
    maxHeight: '100dvh',
    overflowY: 'auto',
    marginInline: 'auto',
    marginBlockStart: 'auto',
    marginBlockEnd: { default: 0, '@media (min-width: 640px)': 'auto' },
    padding: space.xxl,
    borderWidth: 0,
    borderStyle: 'solid',
    borderRadius: {
      default: '20px 20px 0 0',
      '@media (min-width: 640px)': radius.xl,
    },
    backgroundColor: color.surfaceRaised,
    color: color.text,
    boxShadow: '0 -8px 48px rgba(0,22,16,0.3)',
    '::backdrop': { backgroundColor: 'rgba(4,30,22,0.66)' },
  },
  title: {
    fontFamily: fontFamily.display,
    fontSize: fontSize.xl,
    fontWeight: fontWeight.regular,
    letterSpacing: '-0.02em',
  },
  hint: {
    marginBlockStart: space.sm,
    marginBlockEnd: space.lg,
    fontSize: fontSize.sm,
    lineHeight: 1.4,
    color: color.textMuted,
  },
  options: { borderWidth: 0, borderStyle: 'solid', minWidth: 0 },
  option: {
    display: 'flex',
    minHeight: '60px',
    alignItems: 'center',
    gap: space.md,
    paddingBlock: space.sm,
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: color.border,
    fontWeight: fontWeight.semibold,
    cursor: 'pointer',
  },
  radio: {
    height: '20px',
    width: '20px',
    flexShrink: 0,
    marginInlineStart: 'auto',
    accentColor: color.accent,
    cursor: 'pointer',
  },
  sample: {
    position: 'relative',
    display: 'grid',
    height: '42px',
    width: '30px',
    flexShrink: 0,
    placeItems: 'center',
    overflow: 'hidden',
    borderRadius: '3px',
    backgroundColor: '#efe8d5',
    fontSize: '16px',
    fontWeight: fontWeight.bold,
    lineHeight: 1.05,
    textAlign: 'center',
    whiteSpace: 'pre',
    color: color.boardRed,
    boxShadow: '0 1px 3px rgba(0,0,0,0.25)',
  },
  done: { display: 'grid', marginBlockStart: space.md },
});

export interface BoardSettingsProps {
  largeFaces: boolean;
  onChooseFaces: (large: boolean) => void;
}

/** The gear on the game table: how cards look on this device's board. */
export function BoardSettings({
  largeFaces,
  onChooseFaces,
}: BoardSettingsProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();

  return (
    <>
      <button
        type="button"
        aria-label="Board settings"
        aria-haspopup="dialog"
        title="Board settings"
        onClick={() => dialog.current?.showModal()}
        {...stylex.props(styles.open)}
      >
        <GameIcon name="settings" size="24px" />
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-hint`}
        {...stylex.props(styles.dialog)}
      >
        <h2 id={`${id}-title`} {...stylex.props(styles.title)}>
          Board faces
        </h2>
        <p id={`${id}-hint`} {...stylex.props(styles.hint)}>
          Choose how cards look on your board. Your hand always shows full
          cards.
        </p>
        <fieldset
          aria-labelledby={`${id}-title`}
          {...stylex.props(styles.options)}
        >
          <label {...stylex.props(styles.option)}>
            <span aria-hidden {...stylex.props(styles.sample)}>
              <Image
                src={cardAssetPath('7H')}
                alt=""
                fill
                sizes="30px"
                unoptimized
              />
            </span>
            Full cards
            <input
              type="radio"
              name={id}
              checked={!largeFaces}
              onChange={() => onChooseFaces(false)}
              {...stylex.props(styles.radio)}
            />
          </label>
          <label {...stylex.props(styles.option)}>
            <span aria-hidden {...stylex.props(styles.sample)}>
              {'7\n♥'}
            </span>
            Large ranks &amp; suits
            <input
              type="radio"
              name={id}
              checked={largeFaces}
              onChange={() => onChooseFaces(true)}
              {...stylex.props(styles.radio)}
            />
          </label>
        </fieldset>
        <div {...stylex.props(styles.done)}>
          <Button size="lg" onClick={() => dialog.current?.close()}>
            Done
          </Button>
        </div>
      </dialog>
    </>
  );
}
