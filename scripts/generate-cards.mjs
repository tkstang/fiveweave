#!/usr/bin/env node
/**
 * Draws the Clubhouse Classic deck: 52 faces and two backs, for web and iPhone.
 *
 * Every shape is defined below as plain path data. Nothing is traced or
 * imported, and the cards contain no text, so they need no font. Shapes of one
 * color are merged into one path to keep a full board cheap to render.
 *
 *   node scripts/generate-cards.mjs          write both card folders
 *   node scripts/generate-cards.mjs --check  fail if a committed card differs
 *
 * File names use `T` for ten, matching BOARD_MAP in `@sequence/game-logic`.
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const outputDirs = [
  path.join(root, 'apps/web/public/cards'),
  path.join(root, 'apps/mobile/src/assets/cards'),
];

const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K'];
const SUITS = ['C', 'D', 'H', 'S'];

const IVORY = '#fff7e4';
const FRAME = '#d7c399';
const GOLD = '#ac7930';
const INK = '#122e2a';
const RED = '#ac3033';
const BACKS = {
  BLUE_BACK: { ground: '#1f4468', strand: '#6f93b3' },
  RED_BACK: { ground: '#7f2629', strand: '#c98a70' },
};

// Shapes are drawn on a card 100 units wide, then scaled to the viewBox that
// both apps size their cards from.
const VIEW_WIDTH = 224.225;
const VIEW_HEIGHT = 312.808;
const SCALE = VIEW_WIDTH / 100;
const HEIGHT = VIEW_HEIGHT / SCALE;
const MIDDLE = HEIGHT / 2;

const round = (value) => String(Math.round(value * 100) / 100 || 0);

// --- Path helpers. Paths use absolute M, L, C and Z only. -------------------

/** Moves path data by a matrix [a b c d e f], as in SVG's `matrix()`. */
function transform(d, [a, b, c, e, x, y]) {
  // Points can arrive as very small numbers such as 4e-16.
  return d.replace(
    /(-?[\d.]+(?:e-?\d+)?) (-?[\d.]+(?:e-?\d+)?)/g,
    (_, px, py) =>
      `${(a * px + c * py + x).toFixed(4)} ${(b * px + e * py + y).toFixed(4)}`,
  );
}

/** Scales a shape, turns it (degrees) and moves its origin to x, y. */
function place(d, x, y, scale = 1, degrees = 0) {
  const angle = (degrees * Math.PI) / 180;
  const cos = Math.cos(angle) * scale;
  const sin = Math.sin(angle) * scale;
  return transform(d, [cos, sin, -sin, cos, x, y]);
}

const halfTurn = (d) => transform(d, [-1, 0, 0, -1, 100, HEIGHT]);

const polygon = (...points) =>
  `M${points.map(([x, y]) => `${x} ${y}`).join('L')}Z`;

const rect = (x, y, width, height) =>
  polygon([x, y], [x + width, y], [x + width, y + height], [x, y + height]);

/** Ellipse. `hole` reverses its direction, which cuts it out of a shape. */
function ellipse(cx, cy, rx, ry, hole = false) {
  const k = 0.5523;
  const sx = hole ? -rx : rx;
  return (
    `M${cx - sx} ${cy}` +
    `C${cx - sx} ${cy - ry * k} ${cx - sx * k} ${cy - ry} ${cx} ${cy - ry}` +
    `C${cx + sx * k} ${cy - ry} ${cx + sx} ${cy - ry * k} ${cx + sx} ${cy}` +
    `C${cx + sx} ${cy + ry * k} ${cx + sx * k} ${cy + ry} ${cx} ${cy + ry}` +
    `C${cx - sx * k} ${cy + ry} ${cx - sx} ${cy + ry * k} ${cx - sx} ${cy}Z`
  );
}

function roundedRect(x, y, width, height, r) {
  const k = r * 0.4477;
  const [right, bottom] = [x + width, y + height];
  return (
    `M${x + r} ${y}L${right - r} ${y}` +
    `C${right - k} ${y} ${right} ${y + k} ${right} ${y + r}` +
    `L${right} ${bottom - r}` +
    `C${right} ${bottom - k} ${right - k} ${bottom} ${right - r} ${bottom}` +
    `L${x + r} ${bottom}` +
    `C${x + k} ${bottom} ${x} ${bottom - k} ${x} ${bottom - r}` +
    `L${x} ${y + r}C${x} ${y + k} ${x + k} ${y} ${x + r} ${y}Z`
  );
}

/** Joins points with a smooth Catmull-Rom curve, leaving out the first move. */
function smoothCurve(points) {
  return points
    .slice(1)
    .map((point, i) => {
      const from = points[i];
      const before = points[i - 1] ?? from;
      const after = points[i + 2] ?? point;
      const c1 = [0, 1].map((n) => from[n] + (point[n] - before[n]) / 6);
      const c2 = [0, 1].map((n) => point[n] - (after[n] - from[n]) / 6);
      return `C${c1.join(' ')} ${c2.join(' ')} ${point.join(' ')}`;
    })
    .join('');
}

/**
 * Outlines a curve as if drawn with a flat pen: thick where it runs down the
 * card and thin where it runs across. `points` holds cubic Bezier points.
 */
function penStroke(points, thick, thin) {
  const left = [];
  const right = [];
  const steps = 7;
  for (let i = 0; i + 3 < points.length; i += 3) {
    const [p0, p1, p2, p3] = points.slice(i, i + 4);
    for (let step = i === 0 ? 0 : 1; step <= steps; step++) {
      const t = step / steps;
      const u = 1 - t;
      const at = (n) =>
        u ** 3 * p0[n] +
        3 * u * u * t * p1[n] +
        3 * u * t * t * p2[n] +
        t ** 3 * p3[n];
      const slope = (n) =>
        u * u * (p1[n] - p0[n]) +
        2 * u * t * (p2[n] - p1[n]) +
        t * t * (p3[n] - p2[n]);
      const length = Math.hypot(slope(0), slope(1));
      const [dx, dy] = [slope(0) / length, slope(1) / length];
      const half = (thin + (thick - thin) * dy * dy) / 2;
      left.push([at(0) + dy * half, at(1) - dx * half]);
      right.push([at(0) - dy * half, at(1) + dx * half]);
    }
  }
  const outline = [...left, ...right.toReversed()];
  const area = outline.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = outline[(i + 1) % outline.length];
    return sum + x * nextY - nextX * y;
  }, 0);
  // Overlapping strokes must share a direction or they would cut holes.
  const [first, second] =
    area >= 0 ? [left, right.toReversed()] : [right, left.toReversed()];
  return `M${first[0].join(' ')}${smoothCurve(first)}L${second[0].join(' ')}${smoothCurve(second)}Z`;
}

// --- Rank lettering: 100 units tall, `width` units wide. --------------------

const THICK = 21;
const THIN = 9;
const pen = (...points) => penStroke(points, THICK, THIN);
const dot = (x, y) => ellipse(x, y, 11, 11);
const serif = (x, width, y) => rect(x, y, width, 8);
const ring = (cx, cy, rx, ry, thick = THICK, thin = THIN) =>
  ellipse(cx, cy, rx, ry) + ellipse(cx, cy, rx - thick, ry - thin, true);

const GLYPHS = {
  A: {
    width: 84,
    d:
      polygon([36, 0], [48, 0], [77, 96], [54, 96], [34, 24]) +
      polygon([36, 0], [44, 12], [19, 96], [9, 96]) +
      rect(20, 62, 36, 9) +
      serif(0, 29, 92) +
      serif(43, 41, 92),
  },
  2: {
    width: 64,
    d:
      dot(14, 27) +
      pen(
        [7, 25],
        [9, 9],
        [20, 4.5],
        [32, 4.5],
        [46, 4.5],
        [51, 15],
        [51, 28],
        [51, 50],
        [26, 66],
        [7, 90],
      ) +
      polygon(
        [3, 100],
        [3, 88],
        [14, 80],
        [52, 82],
        [57, 68],
        [64, 68],
        [61, 100],
      ),
  },
  3: {
    width: 62,
    d:
      dot(14, 22) +
      pen(
        [7, 19],
        [10, 8],
        [20, 4.5],
        [30, 4.5],
        [42, 4.5],
        [48, 13],
        [48, 24],
        [48, 37],
        [38, 46],
        [22, 46],
      ) +
      pen(
        [22, 46],
        [40, 46],
        [51, 55],
        [51, 71],
        [51, 87],
        [43, 95.5],
        [29, 95.5],
        [17, 95.5],
        [8, 90],
        [6, 80],
      ) +
      dot(14, 77),
  },
  4: {
    width: 68,
    d:
      polygon([38, 0], [53, 0], [53, 12], [12, 65], [0, 65]) +
      polygon([0, 65], [68, 65], [68, 75], [0, 75]) +
      rect(36, 0, 19, 96) +
      serif(24, 42, 92),
  },
  5: {
    width: 62,
    d:
      polygon([11, 0], [55, 0], [52, 17], [20, 17], [17, 50], [9, 50]) +
      pen(
        [12, 41],
        [18, 38],
        [24, 37],
        [31, 37],
        [45, 37],
        [51, 50],
        [51, 66],
        [51, 85],
        [43, 95.5],
        [28, 95.5],
        [17, 95.5],
        [8, 90],
        [6, 80],
      ) +
      dot(14, 77),
  },
  6: {
    width: 64,
    d:
      pen(
        [57, 17],
        [52, 8],
        [46, 4.5],
        [38, 4.5],
        [20, 4.5],
        [10.5, 26],
        [10.5, 56],
        [10.5, 60],
        [10.5, 64],
        [10.5, 68],
      ) +
      dot(50, 22) +
      ring(32, 68, 32, 32),
  },
  7: {
    width: 60,
    d:
      polygon([4, 0], [60, 0], [60, 12], [54, 18], [12, 18], [8, 32], [0, 32]) +
      polygon([48, 14], [60, 11], [38, 56], [35, 100], [12, 100], [16, 66]),
  },
  8: {
    width: 64,
    d: ring(32, 25.5, 28, 25.5, 19) + ring(32, 71.5, 32, 28.5),
  },
  0: { width: 60, d: ring(30, 50, 30, 50) },
  1: {
    width: 42,
    d:
      polygon(
        [18, 0],
        [32, 0],
        [32, 96],
        [11, 96],
        [11, 18],
        [0, 24],
        [0, 15],
      ) + serif(0, 42, 92),
  },
  J: {
    width: 64,
    d:
      rect(32, 3, 21, 62) +
      serif(21, 43, 0) +
      pen(
        [42.5, 60],
        [42.5, 88],
        [36, 95.5],
        [23, 95.5],
        [12, 95.5],
        [5, 89],
        [5, 78],
      ) +
      dot(12, 77),
  },
  Q: {
    width: 78,
    d:
      ring(38, 48, 38, 48) +
      polygon(
        [32, 84],
        [48, 84],
        [63, 96],
        [78, 93],
        [78, 100],
        [69, 108],
        [56, 108],
      ),
  },
  K: {
    width: 84,
    d:
      rect(10, 0, 21, 100) +
      serif(0, 41, 0) +
      serif(0, 41, 92) +
      polygon([61, 4], [74, 4], [31, 60], [31, 45]) +
      polygon([37, 41], [50, 27], [80, 96], [56, 96]) +
      serif(49, 35, 0) +
      serif(47, 37, 92),
  },
};
// The nine is the six turned half way round.
GLYPHS[9] = {
  width: 64,
  d: transform(GLYPHS[6].d, [-1, 0, 0, -1, 64, 100]),
};

/** Lettering centered on x, with its top at y. */
function lettering(rank, x, y, height) {
  const parts = rank === 'T' ? [GLYPHS[1], GLYPHS[0]] : [GLYPHS[rank]];
  const gap = 7;
  const scale = height / 100;
  // A ten is squeezed sideways so that it stays clear of the pips.
  const stretch = scale * (rank === 'T' ? 0.86 : 1);
  const width =
    parts.reduce((sum, part) => sum + part.width, 0) + gap * (parts.length - 1);
  let left = x - (width * stretch) / 2;
  return parts
    .map((part) => {
      const d = transform(part.d, [stretch, 0, 0, scale, left, y]);
      left += (part.width + gap) * stretch;
      return d;
    })
    .join('');
}

// --- Suits: one unit tall, centered on the origin. --------------------------

const foot =
  'M0.045 0.12C0.05 0.34 0.1 0.45 0.2 0.5L-0.2 0.5C-0.1 0.45 -0.05 0.34 -0.045 0.12Z';
const SUIT_PATHS = {
  C:
    ellipse(0, -0.26, 0.24, 0.24) +
    ellipse(-0.25, 0.1, 0.235, 0.235) +
    ellipse(0.25, 0.1, 0.235, 0.235) +
    polygon([-0.12, -0.1], [0.12, -0.1], [0.14, 0.16], [-0.14, 0.16]) +
    foot,
  D: 'M0 -0.5C0.09 -0.3 0.23 -0.13 0.39 0C0.23 0.13 0.09 0.3 0 0.5C-0.09 0.3 -0.23 0.13 -0.39 0C-0.23 -0.13 -0.09 -0.3 0 -0.5Z',
  H: 'M0 0.5C-0.1 0.28 -0.5 0.1 -0.5 -0.2C-0.5 -0.37 -0.39 -0.47 -0.26 -0.47C-0.13 -0.47 -0.04 -0.39 0 -0.26C0.04 -0.39 0.13 -0.47 0.26 -0.47C0.39 -0.47 0.5 -0.37 0.5 -0.2C0.5 0.1 0.1 0.28 0 0.5Z',
  S:
    'M0 -0.5C0.09 -0.3 0.48 -0.1 0.48 0.13C0.48 0.27 0.38 0.35 0.26 0.35C0.15 0.35 0.06 0.29 0 0.2C-0.06 0.29 -0.15 0.35 -0.26 0.35C-0.38 0.35 -0.48 0.27 -0.48 0.13C-0.48 -0.1 -0.09 -0.3 0 -0.5Z' +
    foot,
};

// --- Number cards: traditional counts, lower half upside down. --------------

const LEFT = 37.5;
const RIGHT = 62.5;
const pair = (y) => [
  [LEFT, y],
  [RIGHT, y],
];
const PIPS = {
  A: { size: 56, at: [[50, MIDDLE]] },
  2: { size: 25, at: [[50, 32]] },
  3: {
    size: 25,
    at: [
      [50, 30],
      [50, MIDDLE],
    ],
  },
  4: { size: 18, at: pair(32) },
  5: { size: 18, at: [...pair(32), [50, MIDDLE]] },
  6: { size: 18, at: [...pair(32), ...pair(MIDDLE)] },
  7: { size: 17, at: [...pair(27), ...pair(MIDDLE), [50, 48.4]], single: 1 },
  8: { size: 17, at: [...pair(27), ...pair(MIDDLE), [50, 48.4]] },
  9: { size: 15.5, at: [...pair(24), ...pair(54.5), [50, MIDDLE]] },
  T: { size: 15.5, at: [...pair(24), ...pair(54.5), [50, 39.25]] },
};

function pips(rank, suit) {
  const { size, at, single = 0 } = PIPS[rank];
  return at
    .map(([x, y], index) => {
      const pip = place(SUIT_PATHS[suit], x, y, size);
      // Pips on the middle line, and the lone upper pip of a seven, stand once.
      const once = y === MIDDLE || index >= at.length - single;
      return once ? pip : pip + halfTurn(pip);
    })
    .join('');
}

// --- Court cards: geometric gold regalia above the suit. --------------------

const almond = (x, y, width) => {
  const w = width / 2;
  const h = width * 0.36;
  return `M${x - w} ${y}C${x - w * 0.45} ${y - h} ${x + w * 0.45} ${y - h} ${x + w} ${y}C${x + w * 0.45} ${y + h} ${x - w * 0.45} ${y + h} ${x - w} ${y}Z`;
};
const eye = (x, y, width) =>
  almond(x, y, width) +
  ellipse(x, y, width * 0.21, width * 0.21, true) +
  ellipse(x, y, width * 0.1, width * 0.1);

const underline = roundedRect(31, 77, 38, 3.4, 1.7);

const COURTS = {
  // A three-point crown with orbs and a cut-out lozenge.
  K: () => ({
    gold:
      polygon(
        [26, 48],
        [38.5, 58],
        [50, 37],
        [61.5, 58],
        [74, 48],
        [69, 73],
        [31, 73],
      ) +
      ellipse(26, 47, 3.2, 3.2) +
      ellipse(50, 36, 3.6, 3.6) +
      ellipse(74, 47, 3.2, 3.2) +
      polygon([50, 57], [45.5, 63.5], [50, 70], [54.5, 63.5]),
    ink: underline,
  }),
  // A fan-shaped coronet of five petals tipped with pearls.
  Q: () => ({
    gold:
      [-64, -32, 0, 32, 64]
        .map((degrees) =>
          place(
            'M0 0C-7 -9 -7.5 -19 0 -28C7.5 -19 7 -9 0 0Z' +
              ellipse(0, -32, 2.7, 2.7),
            50,
            70,
            1,
            degrees,
          ),
        )
        .join('') + roundedRect(33, 68, 34, 5, 2.5),
    ink: underline,
  }),
  // A feathered cap. The jacks that place a chip anywhere have two eyes; the
  // jacks that remove a chip have one.
  J: (suit) => ({
    gold:
      polygon([33, 56], [37, 42], [59, 38], [67, 56]) +
      roundedRect(27, 57.5, 46, 5, 2.5) +
      'M61 54C59 42 65 33 80 29C82 42 75 51 65 55Z',
    ink:
      suit === 'H' || suit === 'S'
        ? eye(50, 73, 27)
        : eye(38, 73, 21) + eye(62, 73, 21),
  }),
};

// --- Files. -----------------------------------------------------------------

const toFile = (d) =>
  transform(d, [SCALE, 0, 0, SCALE, 0, 0])
    .replace(/-?\d+\.\d+/g, round)
    .replace(/ -/g, '-');
const layer = (fill, d) => `<path fill="${fill}" d="${toFile(d)}"/>`;
const outline = (d, width) =>
  `<path fill="none" stroke="${FRAME}" stroke-width="${width}" d="${toFile(d)}"/>`;

const svg = (...layers) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}">${layers.join('')}</svg>\n`;

const paper =
  layer(IVORY, roundedRect(0, 0, 100, HEIGHT, 4.75)) +
  outline(roundedRect(0.25, 0.25, 99.5, HEIGHT - 0.5, 4.5), 1);

function face(rank, suit) {
  const corner =
    lettering(rank, 14.7, 8.5, 17.5) +
    place(SUIT_PATHS[suit], 14.7, 36.5, 14.5);
  const court = COURTS[rank]?.(suit);
  const center = court
    ? court.ink + place(SUIT_PATHS[suit], 50, 98, 27)
    : pips(rank, suit);
  return svg(
    paper,
    outline(roundedRect(3.6, 3.6, 92.8, HEIGHT - 7.2, 3.4), 1.6),
    ...(court ? [layer(GOLD, court.gold)] : []),
    layer(
      suit === 'D' || suit === 'H' ? RED : INK,
      corner + halfTurn(corner) + center,
    ),
  );
}

/** Pairs of strands that pass over and under each other. */
function back({ ground, strand }) {
  const [columns, rows] = [9, 13];
  const inset = 5.5;
  const width = (100 - 2 * inset) / columns;
  const height = (HEIGHT - 2 * inset) / rows;
  let weave = '';
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const [x, y] = [inset + column * width, inset + row * height];
      for (const offset of [0.14, 0.56]) {
        weave +=
          (row + column) % 2 === 0
            ? rect(x + 0.35, y + offset * height, width - 0.7, 0.3 * height)
            : rect(x + offset * width, y + 0.35, 0.3 * width, height - 0.7);
      }
    }
  }
  return svg(
    paper,
    layer(ground, roundedRect(4.5, 4.5, 91, HEIGHT - 9, 3)),
    layer(strand, weave),
  );
}

const cards = new Map([
  ...RANKS.flatMap((rank) =>
    SUITS.map((suit) => [`${rank}${suit}`, face(rank, suit)]),
  ),
  ...Object.entries(BACKS).map(([name, colors]) => [name, back(colors)]),
]);

const check = process.argv.includes('--check');
const stale = [];
for (const dir of outputDirs) {
  for (const [name, content] of cards) {
    const file = path.join(dir, `${name}.svg`);
    if (!check) fs.writeFileSync(file, content);
    else if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== content)
      stale.push(path.relative(root, file));
  }
}

if (stale.length > 0) {
  console.error(
    `Cards differ from the generator:\n  ${stale.join('\n  ')}\n` +
      'Run node scripts/generate-cards.mjs.',
  );
  process.exit(1);
}
console.log(`${check ? 'Checked' : 'Drew'} ${cards.size} cards for each app.`);
