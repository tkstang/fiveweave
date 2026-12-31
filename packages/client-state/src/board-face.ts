import { parseBoardCell, type Card, type Position } from '@sequence/game-logic';

// Request text presentation so platforms don't substitute emoji for the suit.
const symbols = { C: '♣︎', D: '♦︎', H: '♥︎', S: '♠︎' };

export function boardFace({ rank, suit }: Card) {
  return {
    rank: rank === 'T' ? '10' : rank,
    suit: symbols[suit],
    red: suit === 'H' || suit === 'D',
  };
}

const suits = { C: 'clubs', D: 'diamonds', H: 'hearts', S: 'spades' };
const ranks: Record<string, string> = {
  A: 'ace',
  K: 'king',
  Q: 'queen',
  J: 'jack',
  T: '10',
};

export function describeCard({ rank, suit }: Card): string {
  return `${ranks[rank] ?? rank} of ${suits[suit]}`;
}

export function describePosition(position: Position): string {
  const card = parseBoardCell(position);
  return card.kind === 'corner' ? 'wild corner' : describeCard(card);
}
