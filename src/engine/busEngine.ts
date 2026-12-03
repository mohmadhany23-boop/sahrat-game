import { DEFAULT_BUS_CATEGORY_IDS } from '../data/busCategories.ts';

export const BUS_ARABIC_LETTERS: string[] = [
  'أ', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د',
  'ذ', 'ر', 'ز', 'س', 'ش', 'ص', 'ض', 'ط',
  'ظ', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل', 'م',
  'ن', 'ه', 'و', 'ي',
];

export function normalizeBusChar(ch: string): string {
  const cleaned = ch.replace(/[\u064B-\u065F\u0670]/g, '');
  if (!cleaned) return '';
  const first = cleaned[0];
  if (first === 'أ' || first === 'إ' || first === 'آ' || first === 'ا') return 'ا';
  if (first === 'ى' || first === 'ئ' || first === 'ي') return 'ي';
  if (first === 'ة' || first === 'ه') return 'ه';
  if (first === 'ؤ' || first === 'و') return 'و';
  return first;
}

export function normalizeBusAnswer(input: string): string {
  return Array.from(
    input
      .trim()
      .replace(/[\u064B-\u065F\u0670]/g, '')
      .replace(/\s+/g, ' ')
  )
    .map((ch) => {
      if (ch === 'أ' || ch === 'إ' || ch === 'آ') return 'ا';
      if (ch === 'ى' || ch === 'ئ') return 'ي';
      if (ch === 'ة') return 'ه';
      if (ch === 'ؤ') return 'و';
      return ch;
    })
    .join('')
    .toLowerCase();
}

export function pickBusLetter(
  usedLetters: string[] = [],
  rng: () => number = Math.random
): string {
  const usedSet = new Set(usedLetters);
  const available = BUS_ARABIC_LETTERS.filter((l) => !usedSet.has(l));
  const pool = available.length > 0 ? available : BUS_ARABIC_LETTERS;
  return pool[Math.floor(rng() * pool.length)];
}

export function validateBusEntry(
  rawText: string | undefined,
  requiredLetter: string
): { valid: boolean; trimmed: string; normalized: string } {
  const trimmed = (rawText ?? '').trim();
  if (trimmed.length < 2) {
    return { valid: false, trimmed, normalized: '' };
  }
  const normalized = normalizeBusAnswer(trimmed);
  const firstChar = normalizeBusChar(normalized[0] ?? '');
  const expectedChar = normalizeBusChar(requiredLetter);
  if (!firstChar || firstChar !== expectedChar) {
    return { valid: false, trimmed, normalized };
  }
  return { valid: true, trimmed, normalized };
}

export interface BusScoredCell {
  playerId: string;
  categoryId: string;
  rawText: string;
  normalized: string;
  valid: boolean;
  points: 0 | 5 | 10;
  status: 'empty_or_invalid' | 'shared' | 'unique';
}

export interface BusRoundScoreResult {
  letter: string;
  cellsByPlayer: Record<string, Record<string, BusScoredCell>>;
  roundTotalsByPlayer: Record<string, number>;
}

/**
 * Scores one Autobees Complete round across all players and categories.
 * Unique valid answer = 10 pts, Shared valid answer = 5 pts, Empty or invalid letter = 0 pts.
 * `overrides` lets players/host explicitly accept or reject disputed words (keyed `${playerId}::${categoryId}`).
 */
export function scoreBusRound(
  submissionsByPlayerId: Record<string, Record<string, string>>,
  activeCategoryIds: string[],
  roundLetter: string,
  overrides: Record<string, boolean> = {}
): BusRoundScoreResult {
  const playerIds = Object.keys(submissionsByPlayerId);
  const cellsByPlayer: Record<string, Record<string, BusScoredCell>> = {};
  const roundTotalsByPlayer: Record<string, number> = {};

  for (const pid of playerIds) {
    cellsByPlayer[pid] = {};
    roundTotalsByPlayer[pid] = 0;
  }

  for (const catId of activeCategoryIds) {
    const answerFreq: Record<string, number> = {};
    const prelim: Record<
      string,
      { trimmed: string; normalized: string; valid: boolean }
    > = {};

    for (const pid of playerIds) {
      const raw = submissionsByPlayerId[pid]?.[catId] ?? '';
      const check = validateBusEntry(raw, roundLetter);
      const overrideKey = `${pid}::${catId}`;
      const effectiveValid =
        overrideKey in overrides
          ? overrides[overrideKey] && check.trimmed.length >= 2
          : check.valid;

      const normalized = check.normalized || normalizeBusAnswer(check.trimmed);
      prelim[pid] = {
        trimmed: check.trimmed,
        normalized,
        valid: effectiveValid,
      };

      if (effectiveValid && normalized) {
        answerFreq[normalized] = (answerFreq[normalized] ?? 0) + 1;
      }
    }

    for (const pid of playerIds) {
      const item = prelim[pid];
      if (!item.valid || !item.normalized) {
        cellsByPlayer[pid][catId] = {
          playerId: pid,
          categoryId: catId,
          rawText: item.trimmed,
          normalized: item.normalized,
          valid: false,
          points: 0,
          status: 'empty_or_invalid',
        };
      } else {
        const count = answerFreq[item.normalized] ?? 1;
        const points: 5 | 10 = count > 1 ? 5 : 10;
        cellsByPlayer[pid][catId] = {
          playerId: pid,
          categoryId: catId,
          rawText: item.trimmed,
          normalized: item.normalized,
          valid: true,
          points,
          status: count > 1 ? 'shared' : 'unique',
        };
        roundTotalsByPlayer[pid] += points;
      }
    }
  }

  return {
    letter: roundLetter,
    cellsByPlayer,
    roundTotalsByPlayer,
  };
}

// --- Shared WebSocket Room Types ---

export type BusRoomPhase = 'lobby' | 'playing' | 'review';

export interface BusRoomPlayer {
  id: string;
  name: string;
  isHost: boolean;
  connected: boolean;
  totalScore: number;
  hasSubmitted: boolean;
}

export interface BusRoomPublicState {
  roomCode: string;
  phase: BusRoomPhase;
  hostId: string;
  categoryIds: string[];
  roundNumber: number;
  currentLetter: string;
  stoppedByPlayerId: string | null;
  stoppedByPlayerName: string | null;
  players: BusRoomPlayer[];
  roundResult: BusRoundScoreResult | null;
  overrides: Record<string, boolean>;
}

export const INITIAL_BUS_CATEGORIES = DEFAULT_BUS_CATEGORY_IDS;

export type BusClientMessage =
  | { type: 'create_room'; playerName: string; categoryIds?: string[] }
  | { type: 'join_room'; roomCode: string; playerName: string; reconnectPlayerId?: string }
  | { type: 'update_categories'; categoryIds: string[] }
  | { type: 'start_round' }
  | { type: 'sync_draft'; answers: Record<string, string> }
  | { type: 'stop_round'; answers: Record<string, string> }
  | { type: 'submit_answers'; answers: Record<string, string> }
  | { type: 'toggle_override'; targetPlayerId: string; categoryId: string }
  | { type: 'finish_review'; startNextRound: boolean }
  | { type: 'ping' };

export type BusServerMessage =
  | { type: 'joined'; playerId: string; roomCode: string; state: BusRoomPublicState }
  | { type: 'room_state'; state: BusRoomPublicState }
  | { type: 'round_stopped'; stoppedByPlayerId: string; stoppedByPlayerName: string }
  | { type: 'error'; message: string }
  | { type: 'pong' };
