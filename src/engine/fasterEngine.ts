import { ARABIC_LETTERS } from '../data/fasterCategories';
import { normalizeArabicText } from './spyEngine';
import { Player } from './storage';

export type FasterGameMode = 'classic' | 'free_category' | 'rotating_letter';

export interface FasterStanding {
  playerId: string;
  playerName: string;
  losses: number;
  rank: number;
}

export function generateSecretBombDurationMs(rng: () => number = Math.random): number {
  const minMs = 60_000; // 1 minute
  const maxMs = 180_000; // 3 minutes
  return Math.floor(minMs + rng() * (maxMs - minMs + 1));
}

export function pickRandomArabicLetter(
  excludedLetters: string[] = [],
  rng: () => number = Math.random
): string {
  const excludedSet = new Set(excludedLetters);
  const available = ARABIC_LETTERS.filter((l) => !excludedSet.has(l));
  const pool = available.length > 0 ? available : ARABIC_LETTERS;
  return pool[Math.floor(rng() * pool.length)];
}

export function shouldRotateLetter(passCount: number, mode: FasterGameMode): boolean {
  return mode === 'rotating_letter' && passCount > 0 && passCount % 2 === 0;
}

export function validateFasterAnswer(
  answer: string,
  usedNormalizedAnswers: string[],
  requiredLetter?: string
): { ok: boolean; normalized: string; reason?: string } {
  const normalized = normalizeArabicText(answer);
  if (!normalized) {
    return { ok: false, normalized: '', reason: 'اكتب الإجابة الأول أو مرر الموبايل لو الإجابة شفهية.' };
  }
  if (requiredLetter) {
    const normReq = normalizeArabicText(requiredLetter);
    if (normReq && !normalized.startsWith(normReq)) {
      return {
        ok: false,
        normalized,
        reason: `لازم الكلمة تبدأ بحرف (${requiredLetter})!`,
      };
    }
  }
  if (usedNormalizedAnswers.includes(normalized)) {
    return { ok: false, normalized, reason: 'الإجابة دي اتقالت قبل كده في نفس الجولة! قول حاجة جديدة.' };
  }
  return { ok: true, normalized };
}

export function computeFasterStandings(
  players: Player[],
  lossPoints: Record<string, number>
): FasterStanding[] {
  const sorted = [...players]
    .map((p) => ({
      playerId: p.id,
      playerName: p.name,
      losses: lossPoints[p.id] ?? 0,
    }))
    .sort((a, b) => a.losses - b.losses);

  return sorted.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
  }));
}
