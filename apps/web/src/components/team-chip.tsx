/// <reference types="next/image-types/global" />

import type { Team } from '@sequence/game-logic';
import * as stylex from '@stylexjs/stylex';
import Image from 'next/image';

import blueLocked from '../../../../assets/chips/blue-locked.png';
import blue from '../../../../assets/chips/blue.png';
import greenLocked from '../../../../assets/chips/green-locked.png';
import green from '../../../../assets/chips/green.png';
import redLocked from '../../../../assets/chips/red-locked.png';
import red from '../../../../assets/chips/red.png';

const chips = {
  1: { play: blue, locked: blueLocked },
  2: { play: green, locked: greenLocked },
  3: { play: red, locked: redLocked },
};

const styles = stylex.create({
  disc: {
    position: 'relative',
    display: 'block',
    flexShrink: 0,
    aspectRatio: '1 / 1',
    pointerEvents: 'none',
    filter: 'drop-shadow(0 1.3px 1px rgba(10,21,19,0.55))',
  },
  sized: (size: string) => ({ width: size }),
});

/** Leave alt empty beside a team name. The gold ring is in the art. */
export function TeamChip({
  alt = '',
  id,
  team,
  size,
  locked = false,
}: {
  alt?: string;
  id?: string;
  team: Team;
  size: string;
  locked?: boolean;
}) {
  const art = chips[team];
  return (
    <span {...stylex.props(styles.disc, styles.sized(size))}>
      <Image
        src={locked ? art.locked : art.play}
        id={id}
        alt={alt}
        fill
        unoptimized
        loading="eager"
        draggable={false}
      />
    </span>
  );
}
