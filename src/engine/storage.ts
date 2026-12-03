import { SpyWordEntry } from '../data/spyWords';

export interface Player {
  id: string;
  name: string;
}

export type GameIdentifier =
  | 'spy'
  | 'king'
  | 'faster'
  | 'detective'
  | 'who_in_us'
  | 'charades'
  | 'truth_dare'
  | 'taboo'
  | 'hangman'
  | 'bus_complete'
  | 'mafia'
  | 'pictionary';

export interface RoundHistoryEntry {
  id: string;
  gameId: GameIdentifier;
  gameTitle: string;
  summary: string;
  timestamp: number;
}

const KEYS = {
  PLAYERS: 'sahrat_players_v1',
  USED_SPY_WORDS: 'sahrat_used_spy_words_v1',
  CUSTOM_SPY_WORDS: 'sahrat_custom_spy_words_v1',
  SOUND_ENABLED: 'sahrat_sound_enabled_v1',
  ROUND_HISTORY: 'sahrat_round_history_v1',
  PLAYED_CASES: 'sahrat_played_cases_v1',
  SUPPORTER_AD_FREE: 'sahrat_supporter_ad_free_v1',
} as const;

export const DEFAULT_PLAYERS: Player[] = [
  { id: 'p_1', name: 'أحمد' },
  { id: 'p_2', name: 'سارة' },
  { id: 'p_3', name: 'عمر' },
  { id: 'p_4', name: 'نور' },
];

function safeStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function readJson<T>(key: string, fallback: T): T {
  const storage = safeStorage();
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  const storage = safeStorage();
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function getStoredPlayers(): Player[] {
  const list = readJson<Player[]>(KEYS.PLAYERS, DEFAULT_PLAYERS);
  return Array.isArray(list) && list.length > 0 ? list : DEFAULT_PLAYERS;
}

export function savePlayers(players: Player[]): void {
  writeJson(KEYS.PLAYERS, players);
}

export function getUsedSpyWordIds(): string[] {
  return readJson<string[]>(KEYS.USED_SPY_WORDS, []);
}

export function saveUsedSpyWordIds(ids: string[]): void {
  writeJson(KEYS.USED_SPY_WORDS, ids);
}

export function getCustomSpyWords(): SpyWordEntry[] {
  return readJson<SpyWordEntry[]>(KEYS.CUSTOM_SPY_WORDS, []);
}

export function saveCustomSpyWords(words: SpyWordEntry[]): void {
  writeJson(KEYS.CUSTOM_SPY_WORDS, words);
}

export function getSoundEnabled(): boolean {
  return readJson<boolean>(KEYS.SOUND_ENABLED, true);
}

export function saveSoundEnabled(enabled: boolean): void {
  writeJson(KEYS.SOUND_ENABLED, enabled);
}

export function getRoundHistory(): RoundHistoryEntry[] {
  return readJson<RoundHistoryEntry[]>(KEYS.ROUND_HISTORY, []);
}

export function appendRoundHistory(entry: Omit<RoundHistoryEntry, 'id' | 'timestamp'>): RoundHistoryEntry[] {
  const current = getRoundHistory();
  const next: RoundHistoryEntry[] = [
    {
      ...entry,
      id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
    },
    ...current,
  ].slice(0, 30);
  writeJson(KEYS.ROUND_HISTORY, next);
  return next;
}

export function getPlayedCaseIds(): string[] {
  return readJson<string[]>(KEYS.PLAYED_CASES, []);
}

export function markCasePlayed(caseId: string): string[] {
  const current = getPlayedCaseIds();
  if (current.includes(caseId)) return current;
  const next = [...current, caseId];
  writeJson(KEYS.PLAYED_CASES, next);
  return next;
}

export function getSupporterAdFree(): boolean {
  return readJson<boolean>(KEYS.SUPPORTER_AD_FREE, false);
}

export function saveSupporterAdFree(enabled: boolean): void {
  writeJson(KEYS.SUPPORTER_AD_FREE, enabled);
}

