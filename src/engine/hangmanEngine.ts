export const MAX_HANGMAN_ATTEMPTS = 6;

export const ARABIC_KEYBOARD_ROWS: string[][] = [
  ['أ', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر'],
  ['ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ع', 'غ', 'ف'],
  ['ق', 'ك', 'ل', 'م', 'ن', 'ه', 'و', 'ي', 'ة'],
];

export const ARABIC_KEYBOARD_LETTERS: string[] = ARABIC_KEYBOARD_ROWS.flat();

/**
 * Normalizes individual Arabic characters so guessing "ا" matches أ/إ/آ,
 * "ي" matches ى/ئ, and "ه" matches ة when needed—while allowing explicit ة/أ keys too.
 */
export function normalizeHangmanChar(ch: string): string {
  const cleaned = ch.trim().replace(/[\u064B-\u065F\u0670]/g, '');
  if (!cleaned) return '';
  const first = cleaned[0];
  if (first === 'أ' || first === 'إ' || first === 'آ' || first === 'ا') return 'ا';
  if (first === 'ى' || first === 'ئ' || first === 'ي') return 'ي';
  if (first === 'ؤ' || first === 'و') return 'و';
  if (first === 'ة' || first === 'ه') return 'ه';
  return first;
}

export function normalizeHangmanWordForLetters(word: string): string {
  return Array.from(word.trim())
    .filter((ch) => !/[\u064B-\u065F\u0670]/.test(ch))
    .join('');
}

export type HangmanStatus = 'playing' | 'won' | 'tragedy';

export interface HangmanState {
  targetWord: string;
  clue: string;
  guessedNormalizedLetters: string[];
  wrongAttempts: number;
  maxAttempts: number;
  status: HangmanStatus;
}

export function isCharRevealed(ch: string, guessedNormalizedLetters: string[]): boolean {
  if (ch === ' ' || ch === '-' || ch === 'ـ') return true;
  const norm = normalizeHangmanChar(ch);
  return guessedNormalizedLetters.includes(norm);
}

export function getHangmanWordLetters(word: string): string[] {
  return Array.from(normalizeHangmanWordForLetters(word)).filter(
    (ch) => ch !== ' ' && ch !== '-' && ch !== 'ـ'
  );
}

export function evaluateHangmanStatus(
  targetWord: string,
  guessedNormalizedLetters: string[],
  wrongAttempts: number,
  maxAttempts: number = MAX_HANGMAN_ATTEMPTS
): HangmanStatus {
  if (wrongAttempts >= maxAttempts) {
    return 'tragedy';
  }
  const letters = getHangmanWordLetters(targetWord);
  if (letters.length > 0 && letters.every((ch) => isCharRevealed(ch, guessedNormalizedLetters))) {
    return 'won';
  }
  return 'playing';
}

export function createHangmanState(targetWord: string, clue = ''): HangmanState {
  return {
    targetWord: normalizeHangmanWordForLetters(targetWord),
    clue: clue.trim(),
    guessedNormalizedLetters: [],
    wrongAttempts: 0,
    maxAttempts: MAX_HANGMAN_ATTEMPTS,
    status: 'playing',
  };
}

export function guessHangmanLetter(
  state: HangmanState,
  rawLetter: string
): { nextState: HangmanState; outcome: 'ignored' | 'correct' | 'wrong' } {
  if (state.status !== 'playing') {
    return { nextState: state, outcome: 'ignored' };
  }

  const normGuess = normalizeHangmanChar(rawLetter);
  if (!normGuess || state.guessedNormalizedLetters.includes(normGuess)) {
    return { nextState: state, outcome: 'ignored' };
  }

  const nextGuessed = [...state.guessedNormalizedLetters, normGuess];
  const letters = getHangmanWordLetters(state.targetWord);
  const isHit = letters.some((ch) => normalizeHangmanChar(ch) === normGuess);
  const nextWrong = isHit ? state.wrongAttempts : state.wrongAttempts + 1;
  const nextStatus = evaluateHangmanStatus(
    state.targetWord,
    nextGuessed,
    nextWrong,
    state.maxAttempts
  );

  return {
    outcome: isHit ? 'correct' : 'wrong',
    nextState: {
      ...state,
      guessedNormalizedLetters: nextGuessed,
      wrongAttempts: nextWrong,
      status: nextStatus,
    },
  };
}
