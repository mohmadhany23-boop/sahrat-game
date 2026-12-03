import {
  DETECTIVE_CASES,
  DetectiveCase,
  DetectiveCharacter,
  DetectiveDifficulty,
} from '../data/detectiveCases';
import { shuffleArray } from './spyEngine';
import { Player } from './storage';

export interface DetectiveAssignment {
  playerId: string;
  playerName: string;
  character: DetectiveCharacter;
}

export interface DetectiveVoteOutcome {
  voteCounts: Record<string, number>;
  topVotedCharacterIds: string[];
  accusedCharacterId: string | null;
  isTie: boolean;
  culpritCaught: boolean;
  correctVoterIds: string[];
}

export function selectDetectiveCase(
  difficulty: DetectiveDifficulty | 'الكل',
  specificCaseId?: string,
  playedCaseIds: string[] = [],
  rng: () => number = Math.random
): DetectiveCase {
  if (specificCaseId && specificCaseId !== 'random') {
    const exact = DETECTIVE_CASES.find((c) => c.id === specificCaseId);
    if (exact) return exact;
  }

  const byDifficulty =
    difficulty === 'الكل'
      ? DETECTIVE_CASES
      : DETECTIVE_CASES.filter((c) => c.difficulty === difficulty);

  const unplayed = byDifficulty.filter((c) => !playedCaseIds.includes(c.id));
  const pool = unplayed.length > 0 ? unplayed : byDifficulty;

  return pool[Math.floor(rng() * pool.length)];
}

export function assignDetectiveRoles(
  players: Player[],
  detectiveCase: DetectiveCase,
  rng: () => number = Math.random
): DetectiveAssignment[] {
  if (players.length !== 4 && players.length !== 5) {
    throw new Error('لعبة مين المجرم تدعم 4 أو 5 لاعبين فقط.');
  }

  const characters: DetectiveCharacter[] =
    players.length === 5
      ? [...detectiveCase.coreCharacters, detectiveCase.fifthCharacter]
      : [...detectiveCase.coreCharacters];

  const shuffledCharacters = shuffleArray(characters, rng);

  return players.map((player, idx) => ({
    playerId: player.id,
    playerName: player.name,
    character: shuffledCharacters[idx],
  }));
}

export function getStageClues(
  detectiveCase: DetectiveCase,
  stageIndex: number,
  playerCount: 4 | 5
): { stageTitle: string; clues: string[] } {
  const stage = detectiveCase.evidenceStages[stageIndex];
  if (!stage) {
    throw new Error('مرحلة الأدلة غير موجودة.');
  }
  const clues = [...stage.clues];
  if (playerCount === 5 && stage.fifthPlayerBonusClue) {
    clues.push(stage.fifthPlayerBonusClue);
  }
  return {
    stageTitle: stage.stageTitle,
    clues,
  };
}

export function tallyDetectiveVotes(
  votes: Record<string, string>,
  assignments: DetectiveAssignment[],
  culpritCharacterId: string
): DetectiveVoteOutcome {
  const voteCounts: Record<string, number> = {};
  for (const a of assignments) {
    voteCounts[a.character.id] = 0;
  }

  const validVoterIds = new Set(assignments.map((a) => a.playerId));
  const correctVoterIds: string[] = [];

  for (const [voterId, targetCharId] of Object.entries(votes)) {
    if (!validVoterIds.has(voterId)) continue;
    if (voteCounts[targetCharId] !== undefined) {
      voteCounts[targetCharId] += 1;
      if (targetCharId === culpritCharacterId) {
        correctVoterIds.push(voterId);
      }
    }
  }

  let maxVotes = 0;
  for (const count of Object.values(voteCounts)) {
    if (count > maxVotes) maxVotes = count;
  }

  const topVotedCharacterIds =
    maxVotes > 0
      ? Object.entries(voteCounts)
          .filter(([, count]) => count === maxVotes)
          .map(([id]) => id)
      : [];

  const isTie = topVotedCharacterIds.length !== 1;
  const accusedCharacterId = !isTie ? topVotedCharacterIds[0] : null;
  const culpritCaught = accusedCharacterId === culpritCharacterId;

  return {
    voteCounts,
    topVotedCharacterIds,
    accusedCharacterId,
    isTie,
    culpritCaught,
    correctVoterIds,
  };
}
