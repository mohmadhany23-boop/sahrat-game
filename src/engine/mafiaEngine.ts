import { shuffleArray } from './spyEngine';
import { Player } from './storage';

export type MafiaRole = 'مافيا' | 'دكتور' | 'محقق' | 'مواطن';

export interface MafiaPlayerState {
  playerId: string;
  playerName: string;
  role: MafiaRole;
  alive: boolean;
}

export interface MafiaNightOutcome {
  eliminatedPlayerId: string | null;
  eliminatedPlayerName: string | null;
  wasSavedByDoctor: boolean;
}

export type MafiaWinner = 'village' | 'mafia' | null;

export function getMafiaCounts(playerCount: number): {
  mafiaCount: number;
  hasDoctor: boolean;
  hasDetective: boolean;
} {
  const mafiaCount = playerCount >= 11 ? 3 : playerCount >= 7 ? 2 : 1;
  return {
    mafiaCount,
    hasDoctor: playerCount >= 4,
    hasDetective: playerCount >= 5,
  };
}

export function assignMafiaRoles(
  players: Player[],
  rng: () => number = Math.random
): MafiaPlayerState[] {
  if (players.length < 4 || players.length > 15) {
    throw new Error('لعبة مافيا الليل تحتاج من 4 إلى 15 لاعبًا.');
  }

  const { mafiaCount, hasDoctor, hasDetective } = getMafiaCounts(players.length);
  const roles: MafiaRole[] = [];
  for (let i = 0; i < mafiaCount; i++) roles.push('مافيا');
  if (hasDoctor) roles.push('دكتور');
  if (hasDetective) roles.push('محقق');
  while (roles.length < players.length) {
    roles.push('مواطن');
  }

  const shuffledRoles = shuffleArray(roles, rng);
  return players.map((p, idx) => ({
    playerId: p.id,
    playerName: p.name,
    role: shuffledRoles[idx],
    alive: true,
  }));
}

export function resolveMafiaNight(
  roster: MafiaPlayerState[],
  mafiaTargetId: string | null,
  doctorSaveId: string | null
): MafiaNightOutcome {
  if (!mafiaTargetId) {
    return {
      eliminatedPlayerId: null,
      eliminatedPlayerName: null,
      wasSavedByDoctor: false,
    };
  }

  if (doctorSaveId && doctorSaveId === mafiaTargetId) {
    return {
      eliminatedPlayerId: null,
      eliminatedPlayerName: null,
      wasSavedByDoctor: true,
    };
  }

  const target = roster.find((p) => p.playerId === mafiaTargetId && p.alive);
  if (!target) {
    return {
      eliminatedPlayerId: null,
      eliminatedPlayerName: null,
      wasSavedByDoctor: false,
    };
  }

  return {
    eliminatedPlayerId: target.playerId,
    eliminatedPlayerName: target.playerName,
    wasSavedByDoctor: false,
  };
}

export function tallyMafiaDayVotes(
  votes: Record<string, string>,
  alivePlayers: MafiaPlayerState[]
): {
  voteCounts: Record<string, number>;
  eliminatedId: string | null;
  isTie: boolean;
} {
  const voteCounts: Record<string, number> = {};
  const aliveSet = new Set(alivePlayers.map((p) => p.playerId));
  for (const p of alivePlayers) {
    voteCounts[p.playerId] = 0;
  }

  for (const [voterId, targetId] of Object.entries(votes)) {
    if (aliveSet.has(voterId) && aliveSet.has(targetId)) {
      voteCounts[targetId] += 1;
    }
  }

  let maxVotes = 0;
  for (const count of Object.values(voteCounts)) {
    if (count > maxVotes) maxVotes = count;
  }

  const topIds =
    maxVotes > 0
      ? Object.entries(voteCounts)
          .filter(([, count]) => count === maxVotes)
          .map(([id]) => id)
      : [];

  if (topIds.length !== 1) {
    return { voteCounts, eliminatedId: null, isTie: true };
  }

  return { voteCounts, eliminatedId: topIds[0], isTie: false };
}

export function checkMafiaWinner(roster: MafiaPlayerState[]): MafiaWinner {
  const alive = roster.filter((p) => p.alive);
  const aliveMafia = alive.filter((p) => p.role === 'مافيا').length;
  const aliveVillage = alive.length - aliveMafia;

  if (aliveMafia === 0) return 'village';
  if (aliveMafia >= aliveVillage) return 'mafia';
  return null;
}
