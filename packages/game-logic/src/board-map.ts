/**
 * Fiveweave alternates red and black cards. Hearts and spades occupy the
 * upper left and lower right, clubs and diamonds the opposite quarters.
 * Each matching pair sits in diagonally opposite quarters.
 *
 * Each cell is a position code: a leading copy index (1–4) followed by either
 * `WW` (a wild corner — free space, counts for any team) or a two-character
 * card code (`rank` + `suit`). Ranks use `T` for ten; jacks never appear on
 * the board (they are wild cards in hand). The copy index disambiguates the
 * two physical copies of each card on the 10×10 board.
 */

export const BOARD_SIZE = 10;

/** A raw board position code, e.g. `'1AC'` (Ace of Clubs) or `'1WW'` (corner). */
export type PositionId = string;

export type BoardRank =
  | 'A'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | 'T'
  | 'Q'
  | 'K';

export type BoardSuit = 'C' | 'D' | 'H' | 'S';

export type ParsedBoardCell =
  | { kind: 'corner' }
  | { kind: 'card'; rank: BoardRank; suit: BoardSuit };

// prettier-ignore
export const BOARD_MAP: readonly (readonly PositionId[])[] = [
  ['1WW', '1AH', '17S', '12H', '18S', '1TD', '14C', '1QD', '15C', '2WW'],
  ['15H', '1TS', '14H', '19S', '13H', '18C', '1AD', '17C', '1KD', '16C'],
  ['1QS', '16H', '1KS', '17H', '1AS', '12D', '19C', '13D', '1TC', '14D'],
  ['1TH', '13S', '19H', '12S', '18H', '1AC', '16D', '1KC', '15D', '1QC'],
  ['14S', '1QH', '15S', '1KH', '16S', '17D', '12C', '18D', '13C', '19D'],
  ['27D', '22C', '28D', '23C', '29D', '24S', '2QH', '25S', '2KH', '26S'],
  ['2AC', '26D', '2KC', '25D', '2QC', '2TH', '23S', '29H', '22S', '28H'],
  ['22D', '29C', '23D', '2TC', '24D', '2QS', '26H', '2KS', '27H', '2AS'],
  ['28C', '2AD', '27C', '2KD', '26C', '25H', '2TS', '24H', '29S', '23H'],
  ['3WW', '25C', '2QD', '24C', '2TD', '28S', '22H', '27S', '2AH', '4WW'],
] as const;

const RANKS = new Set<BoardRank>([
  'A',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  'T',
  'Q',
  'K',
]);

const SUITS = new Set<BoardSuit>(['C', 'D', 'H', 'S']);

/** A board coordinate (row, col), zero-based, row 0 = top. */
export interface Coord {
  readonly row: number;
  readonly col: number;
}

/** Position code → coordinate, built once from {@link BOARD_MAP}. */
const COORDS: ReadonlyMap<PositionId, Coord> = (() => {
  const map = new Map<PositionId, Coord>();
  for (let row = 0; row < BOARD_MAP.length; row++) {
    const cells = BOARD_MAP[row]!;
    for (let col = 0; col < cells.length; col++) {
      map.set(cells[col]!, { row, col });
    }
  }
  return map;
})();

/** All position codes (flattened board), in row-major order. */
export const ALL_POSITIONS: readonly PositionId[] = BOARD_MAP.flat();

/** Card code (`rank`+`suit`, e.g. `'AC'`) → its two board position codes. */
const CARD_POSITIONS: ReadonlyMap<string, readonly PositionId[]> = (() => {
  const map = new Map<string, PositionId[]>();
  for (const position of ALL_POSITIONS) {
    const parsed = parseBoardCell(position);
    if (parsed.kind === 'corner') continue;
    const code = `${parsed.rank}${parsed.suit}`;
    const list = map.get(code);
    if (list) {
      list.push(position);
    } else {
      map.set(code, [position]);
    }
  }
  return map;
})();

/**
 * The two board cells a card (by rank+suit) can be placed on. Returns an empty
 * array for cards that never appear on the board (jacks).
 */
export function boardCellsFor(
  rank: BoardRank | 'J',
  suit: BoardSuit,
): readonly PositionId[] {
  return CARD_POSITIONS.get(`${rank}${suit}`) ?? [];
}

/** Look up a position's coordinate. Throws on an unknown code. */
export function coordOf(position: PositionId): Coord {
  const coord = COORDS.get(position);
  if (!coord) {
    throw new Error(`unknown board position: ${position}`);
  }
  return coord;
}

/** The position code at a coordinate, or `undefined` if off-board. */
export function positionAt(row: number, col: number): PositionId | undefined {
  if (row < 0 || row >= BOARD_SIZE || col < 0 || col >= BOARD_SIZE) {
    return undefined;
  }
  return BOARD_MAP[row]![col];
}

/** True when the position code denotes a wild corner (free) cell. */
export function isCorner(position: PositionId): boolean {
  return position.slice(1) === 'WW';
}

/**
 * Parse a board position code into its corner/card meaning, dropping the
 * leading copy index.
 */
export function parseBoardCell(position: PositionId): ParsedBoardCell {
  if (isCorner(position)) {
    return { kind: 'corner' };
  }

  const rank = position[1] as BoardRank;
  const suit = position[2] as BoardSuit;

  if (!RANKS.has(rank) || !SUITS.has(suit)) {
    throw new Error(`Invalid board position code: ${position}`);
  }

  return { kind: 'card', rank, suit };
}
