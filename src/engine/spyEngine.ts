import { BUILTIN_SPY_WORDS, SpyWordEntry } from '../data/spyWords';
import { Player } from './storage';

export interface SpyAssignment {
  playerId: string;
  playerName: string;
  isSpy: boolean;
  word: string | null;
}

export interface SpyVoteResult {
  voteCounts: Record<string, number>;
  topSuspectIds: string[];
  accusedPlayerId: string | null;
  isTie: boolean;
  spyCaught: boolean;
}

export function shuffleArray<T>(items: T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function normalizeArabicText(input: string): string {
  return input
    .trim()
    .replace(/[\u064B-\u065F\u0670]/g, '') // Strip diacritics
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function pickSpyWord(
  categoryId: string,
  usedWordIds: string[],
  customWords: SpyWordEntry[] = [],
  rng: () => number = Math.random
): { wordEntry: SpyWordEntry; nextUsedIds: string[]; poolReset: boolean } {
  const allWords = [...BUILTIN_SPY_WORDS, ...customWords];
  const categoryPool =
    categoryId === 'random'
      ? allWords
      : allWords.filter((item) => item.categoryId === categoryId);

  if (categoryPool.length === 0) {
    throw new Error('لا توجد كلمات متاحة في هذا التصنيف.');
  }

  const usedSet = new Set(usedWordIds);
  let unusedPool = categoryPool.filter((item) => !usedSet.has(item.id));
  let poolReset = false;
  let updatedUsed = [...usedWordIds];

  if (unusedPool.length === 0) {
    // Clear used IDs belonging to this category pool so words cycle cleanly
    const poolIds = new Set(categoryPool.map((w) => w.id));
    updatedUsed = updatedUsed.filter((id) => !poolIds.has(id));
    unusedPool = categoryPool;
    poolReset = true;
  }

  const chosen = unusedPool[Math.floor(rng() * unusedPool.length)];
  updatedUsed.push(chosen.id);

  return {
    wordEntry: chosen,
    nextUsedIds: updatedUsed,
    poolReset,
  };
}

export function getSuggestedSpyCount(playerCount: number): 1 | 2 {
  return playerCount >= 7 ? 2 : 1;
}

export function assignSpyRoles(
  players: Player[],
  wordEntry: SpyWordEntry,
  rng: () => number = Math.random,
  requestedSpyCount: 1 | 2 = 1
): { spyPlayerId: string; spyPlayerIds: string[]; assignments: SpyAssignment[] } {
  if (players.length < 3 || players.length > 15) {
    throw new Error('عدد اللاعبين في لعبة الجاسوس يجب أن يكون من 3 إلى 15 لاعبًا.');
  }

  const actualSpyCount: 1 | 2 = requestedSpyCount === 2 && players.length >= 6 ? 2 : 1;
  const shuffledIndexes = shuffleArray(
    players.map((_, idx) => idx),
    rng
  );
  const spyIndexSet = new Set(shuffledIndexes.slice(0, actualSpyCount));
  const spyPlayerIds = players.filter((_, idx) => spyIndexSet.has(idx)).map((p) => p.id);

  const assignments: SpyAssignment[] = players.map((player, index) => {
    const isSpy = spyIndexSet.has(index);
    return {
      playerId: player.id,
      playerName: player.name,
      isSpy,
      word: isSpy ? null : wordEntry.word,
    };
  });

  return {
    spyPlayerId: spyPlayerIds[0],
    spyPlayerIds,
    assignments,
  };
}

export function tallySpyVotes(
  votes: Record<string, string>,
  players: Player[],
  spyPlayerIds: string | string[]
): SpyVoteResult {
  const spySet = new Set(Array.isArray(spyPlayerIds) ? spyPlayerIds : [spyPlayerIds]);
  const voteCounts: Record<string, number> = {};
  for (const player of players) {
    voteCounts[player.id] = 0;
  }

  for (const [voterId, targetId] of Object.entries(votes)) {
    if (voteCounts[voterId] !== undefined && voteCounts[targetId] !== undefined) {
      voteCounts[targetId] += 1;
    }
  }

  let maxVotes = 0;
  for (const count of Object.values(voteCounts)) {
    if (count > maxVotes) maxVotes = count;
  }

  const topSuspectIds =
    maxVotes > 0
      ? Object.entries(voteCounts)
          .filter(([, count]) => count === maxVotes)
          .map(([id]) => id)
      : [];

  const isTie = topSuspectIds.length !== 1;
  const accusedPlayerId = !isTie ? topSuspectIds[0] : null;
  const spyCaught = accusedPlayerId !== null && spySet.has(accusedPlayerId);

  return {
    voteCounts,
    topSuspectIds,
    accusedPlayerId,
    isTie,
    spyCaught,
  };
}

export function buildSpyGuessOptions(
  wordEntry: SpyWordEntry,
  customWords: SpyWordEntry[] = [],
  optionCount = 6,
  rng: () => number = Math.random
): string[] {
  const allWords = [...BUILTIN_SPY_WORDS, ...customWords];
  const sameCategory = allWords.filter(
    (w) => w.categoryId === wordEntry.categoryId && w.id !== wordEntry.id
  );
  const distractors = shuffleArray(sameCategory, rng)
    .slice(0, Math.max(0, optionCount - 1))
    .map((w) => w.word);

  return shuffleArray([wordEntry.word, ...distractors], rng);
}

export function checkSpyWordGuess(guess: string, secretWord: string): boolean {
  const normGuess = normalizeArabicText(guess);
  const normSecret = normalizeArabicText(secretWord);
  if (!normGuess) return false;
  return normGuess === normSecret;
}

export interface SpyQuestionOrder {
  id: string;
  askerId: string;
  askerName: string;
  targetId: string;
  targetName: string;
  promptHint: string;
}

const SPY_HINT_QUESTIONS_BY_CATEGORY: Record<string, string[]> = {
  animals: [
    'لو ده ظهر قدامك في الشارع فجأة، هتتصرف إزاي؟',
    'هل ينفع تربيه في البلكونة أو في شقة؟',
    'صوته أو حجمه يخوف أكتر ولا يضحك؟',
  ],
  egyptian_food: [
    'بتتطلب في الغدا الرسمي ولا في سهرة نص الليل؟',
    'لو ضيف غالي جالك البيت، تقدمها ليه ولا تستخسر؟',
    'تتاكل بالمعلقة ولا بالعيش ولا بإيدك؟',
  ],
  places: [
    'تروحه لوحدك ولا لازم معاك شلة؟',
    'اللبس اللي بتلبسه هناك رسمي ولا كاجوال مريح؟',
    'تروحه الصبح بدري ولا بالليل؟',
  ],
};

const GENERIC_CAMO_QUESTIONS: string[] = [
  'أول ما تسمع اسمه بتفتكر الصيف ولا الشتاء أكتر؟',
  'ممكن تلاقيه في بيت جدتك زمان ولا حاجة حديثة؟',
  'لو هديته لواحد صاحبك في عيد ميلاده هيفرح ولا هيستغرب؟',
  'تقدر تشيل الحاجة دي بإيد واحدة ولا تقيلة؟',
  'سعرها في الطبيعي رخيص في المتناول ولا غالي أوي؟',
  'بتستخدمها أو بتشوفها كل يوم ولا في المناسبات بس؟',
  'لو اختفت من مصر بكرة، مين أكتر واحد هيتأثر؟',
  'لونها في دماغك فاتح ولا غامق، وليه؟',
];

export function pickSpySuggestedQuestion(
  categoryId: string,
  rng: () => number = Math.random
): string {
  const specific = SPY_HINT_QUESTIONS_BY_CATEGORY[categoryId] ?? [];
  const pool = [...specific, ...GENERIC_CAMO_QUESTIONS];
  return pool[Math.floor(rng() * pool.length)];
}

/**
 * Generates a shuffled round-robin questioning order where every player asks
 * exactly one other player and gets asked once (no self-questions).
 */
export function generateSpyQuestionOrders(
  players: Player[],
  categoryId: string = 'random',
  rng: () => number = Math.random
): SpyQuestionOrder[] {
  if (players.length < 2) return [];
  const shuffled = shuffleArray(players, rng);
  return shuffled.map((asker, idx) => {
    const target = shuffled[(idx + 1) % shuffled.length];
    return {
      id: `order_${idx + 1}_${asker.id}_${target.id}`,
      askerId: asker.id,
      askerName: asker.name,
      targetId: target.id,
      targetName: target.name,
      promptHint: pickSpySuggestedQuestion(categoryId, rng),
    };
  });
}

