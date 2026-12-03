import { ChallengeIntensity, KING_CHALLENGES, KingChallenge } from '../data/kingChallenges';
import { shuffleArray } from './spyEngine';
import { Player } from './storage';

export type KingRole = 'الحرامي' | 'الظابط' | 'الملك' | 'الجلاد';

export const KING_ROLES: KingRole[] = ['الحرامي', 'الظابط', 'الملك', 'الجلاد'];

export interface KingAssignment {
  playerId: string;
  playerName: string;
  role: KingRole;
}

export interface AccusationOutcome {
  isOfficerCorrect: boolean;
  officer: KingAssignment;
  thief: KingAssignment;
  king: KingAssignment;
  executioner: KingAssignment;
  accused: KingAssignment;
  punishedPlayer: KingAssignment;
}

export function assignKingRoles(
  players: Player[],
  rng: () => number = Math.random
): KingAssignment[] {
  if (players.length !== 4) {
    throw new Error('لعبة الحرامي والملك تتطلب 4 لاعبين بالضبط.');
  }

  const shuffledRoles = shuffleArray([...KING_ROLES], rng);
  return players.map((player, idx) => ({
    playerId: player.id,
    playerName: player.name,
    role: shuffledRoles[idx],
  }));
}

export function evaluateOfficerAccusation(
  assignments: KingAssignment[],
  accusedPlayerId: string
): AccusationOutcome {
  const officer = assignments.find((a) => a.role === 'الظابط');
  const thief = assignments.find((a) => a.role === 'الحرامي');
  const king = assignments.find((a) => a.role === 'الملك');
  const executioner = assignments.find((a) => a.role === 'الجلاد');
  const accused = assignments.find((a) => a.playerId === accusedPlayerId);

  if (!officer || !thief || !king || !executioner || !accused) {
    throw new Error('بيانات الأدوار غير مكتملة.');
  }

  const isOfficerCorrect = accused.playerId === thief.playerId;
  const punishedPlayer = isOfficerCorrect ? thief : officer;

  return {
    isOfficerCorrect,
    officer,
    thief,
    king,
    executioner,
    accused,
    punishedPlayer,
  };
}

export type HandStrikeIntensity = 'سخنين' | 'باردين';
export type KingDecreeMode = 'hand_strikes' | 'challenges';

export interface HandStrikeDecree {
  intensity: HandStrikeIntensity;
  count: number;
  executionerInstruction: string;
  strikeLabel: string;
}

export interface MixedHandStrikeDecree {
  hotCount: number;
  coldCount: number;
  totalCount: number;
  hotInstruction: string;
  coldInstruction: string;
  summaryLabel: string;
}

export function selectChallengesForDecree(
  intensity: ChallengeIntensity,
  count: number,
  rng: () => number = Math.random
): KingChallenge[] {
  const clampedCount = Math.max(1, Math.min(10, Math.round(count)));
  const pool = KING_CHALLENGES.filter((c) => c.intensity === intensity);
  const shuffled = shuffleArray(pool, rng);
  return shuffled.slice(0, clampedCount);
}

export function createHandStrikeDecree(
  intensity: HandStrikeIntensity,
  count: number
): HandStrikeDecree {
  const clampedCount = Math.max(1, Math.min(10, Math.round(count)));
  return {
    intensity,
    count: clampedCount,
    executionerInstruction:
      intensity === 'سخنين'
        ? 'اضرب جامد على ظهر يد المحكوم عليه!'
        : 'اضرب أخف ولطيف على ظهر يد المحكوم عليه.',
    strikeLabel: intensity === 'سخنين' ? 'سخنة' : 'باردة',
  };
}

export function createMixedHandStrikeDecree(
  rawHotCount: number,
  rawColdCount: number
): MixedHandStrikeDecree {
  const hotCount = Math.max(0, Math.min(10, Math.round(rawHotCount)));
  const remaining = Math.max(0, 10 - hotCount);
  let coldCount = Math.max(0, Math.min(remaining, Math.round(rawColdCount)));

  if (hotCount + coldCount === 0) {
    coldCount = 1;
  }

  const totalCount = hotCount + coldCount;
  const parts: string[] = [];
  if (hotCount > 0) parts.push(`${hotCount} سخنين`);
  if (coldCount > 0) parts.push(`${coldCount} باردين`);

  return {
    hotCount,
    coldCount,
    totalCount,
    hotInstruction: 'الضرب السخن: اضرب جامد على ظهر يد المحكوم عليه!',
    coldInstruction: 'الضرب البارد: اضرب أخف ولطيف على ظهر يد المحكوم عليه.',
    summaryLabel: `${parts.join(' + ')} (الإجمالي ${totalCount})`,
  };
}
