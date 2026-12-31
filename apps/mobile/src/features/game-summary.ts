import { TEAM_META } from '../game/LobbyTeams.tsx';
import type { HistoryGameRow } from './history/types.ts';

export function teamName(team: number) {
  return team === 1 || team === 2 || team === 3
    ? TEAM_META[team].label
    : `Team ${team}`;
}

// A shared device has two players but the API's win/loss belongs to the account.
export function gameResult(
  game: Pick<HistoryGameRow, 'local' | 'winnerTeam' | 'result'>,
) {
  if (game.local && game.winnerTeam !== null) {
    return {
      label: `${teamName(game.winnerTeam)} won`,
      variant: 'neutral',
    } as const;
  }
  if (!game.local && game.result === 'win') {
    return { label: 'Win', variant: 'accent' } as const;
  }
  if (!game.local && game.result === 'loss') {
    return { label: 'Loss', variant: 'teamRed' } as const;
  }
  return { label: 'No result', variant: 'neutral' } as const;
}

export function finishedDate(iso: string | null): string | null {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
  });
}

export function describeGame(game: HistoryGameRow): string {
  const kind = game.local ? 'Pass & play' : `${game.playerCount} players`;
  const notes = [kind, `${game.mode} mode`];
  if (!game.local) notes.push(`Your team: ${teamName(game.myTeam)}`);
  if (game.endReason === 'concede') notes.push('By concession');
  return notes.join(' · ');
}
