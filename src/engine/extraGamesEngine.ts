import { Player } from './storage';

export interface WhoVoteTallyEntry {
  playerId: string;
  playerName: string;
  votes: number;
  percentage: number;
}

export interface WhoVoteOutcome {
  tally: WhoVoteTallyEntry[];
  winners: WhoVoteTallyEntry[];
  isTie: boolean;
  totalVotes: number;
}

export function tallyWhoVotes(
  votes: Record<string, string>,
  players: Player[]
): WhoVoteOutcome {
  const counts = new Map<string, number>();
  for (const p of players) counts.set(p.id, 0);

  let totalVotes = 0;
  for (const targetId of Object.values(votes)) {
    if (counts.has(targetId)) {
      counts.set(targetId, (counts.get(targetId) ?? 0) + 1);
      totalVotes += 1;
    }
  }

  const tally: WhoVoteTallyEntry[] = players
    .map((p) => {
      const v = counts.get(p.id) ?? 0;
      return {
        playerId: p.id,
        playerName: p.name,
        votes: v,
        percentage: totalVotes > 0 ? Math.round((v / totalVotes) * 100) : 0,
      };
    })
    .sort((a, b) => b.votes - a.votes);

  const maxVotes = tally[0]?.votes ?? 0;
  const winners = maxVotes > 0 ? tally.filter((t) => t.votes === maxVotes) : [];

  return {
    tally,
    winners,
    isTie: winners.length > 1,
    totalVotes,
  };
}

export interface CharadesTeam {
  id: 'team_a' | 'team_b';
  name: string;
  players: Player[];
}

export function splitPlayersIntoTeams(players: Player[]): [CharadesTeam, CharadesTeam] {
  const teamA: Player[] = [];
  const teamB: Player[] = [];
  players.forEach((p, idx) => {
    if (idx % 2 === 0) teamA.push(p);
    else teamB.push(p);
  });
  return [
    { id: 'team_a', name: 'فريق النجوم', players: teamA },
    { id: 'team_b', name: 'فريق الأساطير', players: teamB },
  ];
}

export function pickUnusedItem<T extends { id: string }>(
  pool: T[],
  usedIds: string[],
  rng: () => number = Math.random
): { item: T; nextUsedIds: string[]; poolReset: boolean } {
  if (pool.length === 0) {
    throw new Error('لا توجد عناصر متاحة في هذه الفئة.');
  }
  const usedSet = new Set(usedIds);
  let remaining = pool.filter((item) => !usedSet.has(item.id));
  let poolReset = false;

  if (remaining.length === 0) {
    remaining = pool;
    poolReset = true;
  }

  const idx = Math.floor(rng() * remaining.length);
  const picked = remaining[idx];
  const poolIdSet = new Set(pool.map((i) => i.id));
  const nextUsedIds = poolReset
    ? [...usedIds.filter((id) => !poolIdSet.has(id)), picked.id]
    : [...usedIds, picked.id];

  return { item: picked, nextUsedIds, poolReset };
}

export function applyTabooDelta(currentScore: number, action: 'correct' | 'taboo' | 'skip'): number {
  if (action === 'correct') return currentScore + 1;
  if (action === 'taboo') return Math.max(0, currentScore - 1);
  return currentScore;
}
