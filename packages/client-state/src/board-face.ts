import type { Card } from '@sequence/game-logic';

// Request text presentation so platforms don't substitute emoji for the suit.
const symbols = { C: '♣︎', D: '♦︎', H: '♥︎', S: '♠︎' };

export function boardFace({ rank, suit }: Card) {
  return {
    rank: rank === 'T' ? '10' : rank,
    suit: symbols[suit],
    red: suit === 'H' || suit === 'D',
  };
}
