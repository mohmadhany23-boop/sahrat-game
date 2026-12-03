import test from 'node:test';
import assert from 'node:assert/strict';

import { BUILTIN_SPY_WORDS, SPY_CATEGORIES } from '../data/spyWords';
import { KING_CHALLENGES } from '../data/kingChallenges';
import { ARABIC_LETTERS, FASTER_CATEGORIES } from '../data/fasterCategories';
import { DETECTIVE_CASES } from '../data/detectiveCases';
import { WHO_IN_US_PROMPTS } from '../data/whoInUsPrompts';
import { CHARADES_ITEMS } from '../data/charadesData';
import { TRUTH_DARE_CARDS } from '../data/truthDareData';
import { TABOO_CARDS } from '../data/tabooData';
import { HANGMAN_WORDS } from '../data/hangmanWords';
import { BUS_CATEGORIES, DEFAULT_BUS_CATEGORY_IDS } from '../data/busCategories';
import { PICTIONARY_WORDS } from '../data/pictionaryWords';
import {
  applyTabooDelta,
  pickUnusedItem,
  splitPlayersIntoTeams,
  tallyWhoVotes,
} from './extraGamesEngine';
import {
  createHangmanState,
  guessHangmanLetter,
  MAX_HANGMAN_ATTEMPTS,
} from './hangmanEngine';
import {
  pickBusLetter,
  scoreBusRound,
  validateBusEntry,
} from './busEngine';
import {
  assignMafiaRoles,
  checkMafiaWinner,
  resolveMafiaNight,
  tallyMafiaDayVotes,
} from './mafiaEngine';

import {
  assignSpyRoles,
  buildSpyGuessOptions,
  checkSpyWordGuess,
  generateSpyQuestionOrders,
  pickSpyWord,
  tallySpyVotes,
} from './spyEngine';
import {
  assignKingRoles,
  createHandStrikeDecree,
  createMixedHandStrikeDecree,
  evaluateOfficerAccusation,
  KING_ROLES,
  selectChallengesForDecree,
} from './kingEngine';
import {
  computeFasterStandings,
  generateSecretBombDurationMs,
  pickRandomArabicLetter,
  shouldRotateLetter,
  validateFasterAnswer,
} from './fasterEngine';
import {
  assignDetectiveRoles,
  getStageClues,
  selectDetectiveCase,
  tallyDetectiveVotes,
} from './detectiveEngine';
import { Player } from './storage';

const SAMPLE_4_PLAYERS: Player[] = [
  { id: 'p1', name: 'أحمد' },
  { id: 'p2', name: 'سارة' },
  { id: 'p3', name: 'عمر' },
  { id: 'p4', name: 'نور' },
];

const SAMPLE_5_PLAYERS: Player[] = [
  ...SAMPLE_4_PLAYERS,
  { id: 'p5', name: 'يوسف' },
];

const SAMPLE_6_PLAYERS: Player[] = [
  ...SAMPLE_5_PLAYERS,
  { id: 'p6', name: 'مريم' },
];

test('Spy database has 20 categories and >= 2000 unique words with zero duplicates per category', () => {
  assert.equal(SPY_CATEGORIES.length, 20);
  assert.ok(
    BUILTIN_SPY_WORDS.length >= 2000,
    `Expected >= 2000 words, got ${BUILTIN_SPY_WORDS.length}`
  );

  for (const category of SPY_CATEGORIES) {
    const wordsInCat = BUILTIN_SPY_WORDS.filter((w) => w.categoryId === category.id);
    assert.ok(wordsInCat.length >= 95, `Category ${category.id} has only ${wordsInCat.length} words`);
    const uniqueWords = new Set(wordsInCat.map((w) => w.word));
    assert.equal(uniqueWords.size, wordsInCat.length, `Duplicate words found in ${category.id}`);
  }
});

test('Spy word picker avoids repeats and resets gracefully when category pool finishes', () => {
  const clothes = BUILTIN_SPY_WORDS.filter((w) => w.categoryId === 'clothes');
  const allExceptOne = clothes.slice(0, clothes.length - 1).map((w) => w.id);

  const firstPick = pickSpyWord('clothes', allExceptOne);
  assert.equal(firstPick.poolReset, false);
  assert.equal(firstPick.wordEntry.id, clothes[clothes.length - 1].id);

  const secondPick = pickSpyWord('clothes', firstPick.nextUsedIds);
  assert.equal(secondPick.poolReset, true);
  assert.equal(secondPick.wordEntry.categoryId, 'clothes');
});

test('Spy role assignment supports 1 or 2 spies and enforces 3-15 players', () => {
  const word = BUILTIN_SPY_WORDS[0];
  assert.throws(() => assignSpyRoles(SAMPLE_4_PLAYERS.slice(0, 2), word));

  const single = assignSpyRoles(SAMPLE_5_PLAYERS, word, () => 0.4, 1);
  assert.equal(single.spyPlayerIds.length, 1);
  assert.equal(single.assignments.filter((a) => a.isSpy).length, 1);
  assert.equal(single.assignments.filter((a) => !a.isSpy).length, 4);

  const dual = assignSpyRoles(SAMPLE_6_PLAYERS, word, () => 0.5, 2);
  assert.equal(dual.spyPlayerIds.length, 2);
  const spies = dual.assignments.filter((a) => a.isSpy);
  const civilians = dual.assignments.filter((a) => !a.isSpy);
  assert.equal(spies.length, 2);
  assert.equal(civilians.length, 4);
  for (const s of spies) assert.equal(s.word, null);
  for (const c of civilians) assert.equal(c.word, word.word);
});

test('Spy vote tallying (single and multi-spy) and Arabic word guess normalization work accurately', () => {
  const votes = {
    p1: 'p2',
    p2: 'p3',
    p3: 'p2',
    p4: 'p2',
  };
  const outcome = tallySpyVotes(votes, SAMPLE_4_PLAYERS, ['p2', 'p4']);
  assert.equal(outcome.spyCaught, true);
  assert.equal(outcome.isTie, false);
  assert.equal(outcome.accusedPlayerId, 'p2');

  const guessOpts = buildSpyGuessOptions(BUILTIN_SPY_WORDS[0], [], 6);
  assert.equal(guessOpts.length, 6);
  assert.ok(guessOpts.includes(BUILTIN_SPY_WORDS[0].word));

  assert.equal(checkSpyWordGuess('أهرامات', 'اهرامات'), true);
  assert.equal(checkSpyWordGuess('كنافة', 'كنافه'), true);
  assert.equal(checkSpyWordGuess('ملوخية', 'كشري'), false);
});

test('King & Thief assigns 4 roles, has >= 60 challenges, and caps mixed Hot+Cold strikes at 10 total', () => {
  assert.throws(() => assignKingRoles(SAMPLE_5_PLAYERS));
  assert.throws(() => assignKingRoles(SAMPLE_4_PLAYERS.slice(0, 3)));

  const assigned = assignKingRoles(SAMPLE_4_PLAYERS);
  assert.equal(assigned.length, 4);
  const roleSet = new Set(assigned.map((a) => a.role));
  assert.equal(roleSet.size, 4);
  for (const r of KING_ROLES) {
    assert.ok(roleSet.has(r));
  }

  const thief = assigned.find((a) => a.role === 'الحرامي')!;
  const officer = assigned.find((a) => a.role === 'الظابط')!;
  const king = assigned.find((a) => a.role === 'الملك')!;

  const correctCase = evaluateOfficerAccusation(assigned, thief.playerId);
  assert.equal(correctCase.isOfficerCorrect, true);
  assert.equal(correctCase.punishedPlayer.playerId, thief.playerId);

  const wrongCase = evaluateOfficerAccusation(assigned, king.playerId);
  assert.equal(wrongCase.isOfficerCorrect, false);
  assert.equal(wrongCase.punishedPlayer.playerId, officer.playerId);

  const decree = selectChallengesForDecree('خفيف', 5);
  assert.equal(decree.length, 5);
  assert.ok(KING_CHALLENGES.length >= 60, `Expected >= 60 challenges, got ${KING_CHALLENGES.length}`);

  const hotStrikes = createHandStrikeDecree('سخنين', 10);
  assert.equal(hotStrikes.count, 10);
  assert.ok(hotStrikes.executionerInstruction.includes('جامد'));

  const mixedExact = createMixedHandStrikeDecree(6, 4);
  assert.equal(mixedExact.hotCount, 6);
  assert.equal(mixedExact.coldCount, 4);
  assert.equal(mixedExact.totalCount, 10);

  const mixedCapped = createMixedHandStrikeDecree(7, 6);
  assert.equal(mixedCapped.hotCount, 7);
  assert.equal(mixedCapped.coldCount, 3);
  assert.equal(mixedCapped.totalCount, 10);

  const mixedMin = createMixedHandStrikeDecree(0, 0);
  assert.equal(mixedMin.totalCount, 1);
});

test('Faster game has 24 categories, 3 modes, secret durations 60s-180s, and duplicate check', () => {
  assert.ok(FASTER_CATEGORIES.length >= 24, `Expected >= 24 categories, got ${FASTER_CATEGORIES.length}`);
  assert.ok(ARABIC_LETTERS.length >= 28);

  for (let i = 0; i < 50; i++) {
    const ms = generateSecretBombDurationMs();
    assert.ok(ms >= 60_000 && ms <= 180_000, `Duration ${ms} out of bounds`);
  }

  assert.equal(shouldRotateLetter(0, 'rotating_letter'), false);
  assert.equal(shouldRotateLetter(1, 'rotating_letter'), false);
  assert.equal(shouldRotateLetter(2, 'rotating_letter'), true);
  assert.equal(shouldRotateLetter(4, 'classic'), false);

  const letter = pickRandomArabicLetter();
  assert.ok(ARABIC_LETTERS.includes(letter));

  const first = validateFasterAnswer('تفاحة', []);
  assert.equal(first.ok, true);

  const duplicate = validateFasterAnswer('تفاحه', [first.normalized]);
  assert.equal(duplicate.ok, false);

  const standings = computeFasterStandings(SAMPLE_4_PLAYERS, {
    p1: 2,
    p2: 0,
    p3: 1,
    p4: 3,
  });
  assert.equal(standings[0].playerId, 'p2');
  assert.equal(standings[3].playerId, 'p4');
});

test('Detective cases contain 100 distinct original stories with strict 4/5 player integrity', () => {
  assert.equal(DETECTIVE_CASES.length, 100, `Expected exactly 100 cases, got ${DETECTIVE_CASES.length}`);

  const caseIds = new Set(DETECTIVE_CASES.map((c) => c.id));
  assert.equal(caseIds.size, DETECTIVE_CASES.length, 'Duplicate case IDs found');

  const caseTitles = new Set(DETECTIVE_CASES.map((c) => c.title.trim()));
  assert.equal(caseTitles.size, DETECTIVE_CASES.length, 'Duplicate case titles found');

  const difficulties = new Set(DETECTIVE_CASES.map((c) => c.difficulty));
  assert.ok(difficulties.has('سهل'));
  assert.ok(difficulties.has('متوسط'));
  assert.ok(difficulties.has('صعب'));

  for (const c of DETECTIVE_CASES) {
    assert.equal(c.coreCharacters.length, 4);
    const coreCriminals = c.coreCharacters.filter((ch) => ch.isCriminal);
    assert.equal(coreCriminals.length, 1, `Case ${c.id} must have exactly 1 core criminal`);
    assert.equal(coreCriminals[0].id, c.solution.culpritCharacterId);
    assert.equal(c.fifthCharacter.isCriminal, false);

    // Ensure no duplicate character names or IDs between core 4 and 5th character
    const allChars = [...c.coreCharacters, c.fifthCharacter];
    const idSet = new Set(allChars.map((ch) => ch.id));
    const nameSet = new Set(allChars.map((ch) => ch.name));
    assert.equal(idSet.size, 5, `Duplicate character IDs in ${c.id}`);
    assert.equal(nameSet.size, 5, `Duplicate character names in ${c.id}`);

    assert.equal(c.evidenceStages.length, 3);
    assert.ok(c.solution.howItHappened.length > 20);
    assert.ok(c.solution.decisiveClues.length >= 2);
  }
});

test('Detective engine assigns 4 or 5 distinct characters, reveals staged clues, and tallies votes', () => {
  const sampleCase = selectDetectiveCase('متوسط');
  const assigned4 = assignDetectiveRoles(SAMPLE_4_PLAYERS, sampleCase);
  assert.equal(assigned4.length, 4);

  const assigned5 = assignDetectiveRoles(SAMPLE_5_PLAYERS, sampleCase);
  assert.equal(assigned5.length, 5);
  assert.equal(new Set(assigned5.map((a) => a.character.id)).size, 5);

  const stage4 = getStageClues(sampleCase, 0, 4);
  const stage5 = getStageClues(sampleCase, 0, 5);
  assert.ok(stage5.clues.length >= stage4.clues.length);

  const culpritId = sampleCase.solution.culpritCharacterId;
  const votes = {
    p1: culpritId,
    p2: culpritId,
    p3: assigned5.find((a) => a.character.id !== culpritId)!.character.id,
    p4: culpritId,
    p5: assigned5.find((a) => a.character.id !== culpritId)!.character.id,
  };
  const outcome = tallyDetectiveVotes(votes, assigned5, culpritId);
  assert.equal(outcome.culpritCaught, true);
  assert.equal(outcome.correctVoterIds.length, 3);
});

test('Extra 4 party games datasets have rich unique Egyptian content', () => {
  assert.ok(WHO_IN_US_PROMPTS.length >= 120, `Expected >= 120 WhoInUs prompts, got ${WHO_IN_US_PROMPTS.length}`);
  assert.equal(new Set(WHO_IN_US_PROMPTS.map((p) => p.id)).size, WHO_IN_US_PROMPTS.length);
  assert.equal(new Set(WHO_IN_US_PROMPTS.map((p) => p.text)).size, WHO_IN_US_PROMPTS.length);

  assert.ok(CHARADES_ITEMS.length >= 200, `Expected >= 200 Charades items, got ${CHARADES_ITEMS.length}`);
  assert.equal(new Set(CHARADES_ITEMS.map((c) => c.id)).size, CHARADES_ITEMS.length);

  assert.ok(TRUTH_DARE_CARDS.length >= 140, `Expected >= 140 TruthDare cards, got ${TRUTH_DARE_CARDS.length}`);
  assert.equal(new Set(TRUTH_DARE_CARDS.map((t) => t.id)).size, TRUTH_DARE_CARDS.length);
  assert.ok(TRUTH_DARE_CARDS.some((t) => t.kind === 'truth'));
  assert.ok(TRUTH_DARE_CARDS.some((t) => t.kind === 'dare'));

  assert.ok(TABOO_CARDS.length >= 120, `Expected >= 120 Taboo cards, got ${TABOO_CARDS.length}`);
  assert.equal(new Set(TABOO_CARDS.map((t) => t.id)).size, TABOO_CARDS.length);
  for (const card of TABOO_CARDS) {
    assert.equal(card.forbidden.length, 4, `Taboo card ${card.id} must have 4 forbidden words`);
    const uniqueForbidden = new Set(card.forbidden.map((f) => f.trim()));
    assert.equal(uniqueForbidden.size, 4, `Duplicate forbidden words in Taboo card ${card.id}`);
  }
});

test('Extra games engine handles vote tallying, team splitting, unused item picking, and taboo score floor', () => {
  const votes = { p1: 'p2', p2: 'p3', p3: 'p2', p4: 'p2' };
  const outcome = tallyWhoVotes(votes, SAMPLE_4_PLAYERS);
  assert.equal(outcome.isTie, false);
  assert.equal(outcome.winners[0].playerId, 'p2');
  assert.equal(outcome.tally[0].votes, 3);

  const [teamA, teamB] = splitPlayersIntoTeams(SAMPLE_5_PLAYERS);
  assert.equal(teamA.players.length + teamB.players.length, 5);
  assert.ok(Math.abs(teamA.players.length - teamB.players.length) <= 1);

  const pool = [
    { id: 'a', label: '1' },
    { id: 'b', label: '2' },
  ];
  const first = pickUnusedItem(pool, ['a']);
  assert.equal(first.item.id, 'b');
  assert.equal(first.poolReset, false);
  const second = pickUnusedItem(pool, first.nextUsedIds);
  assert.equal(second.poolReset, true);

  assert.equal(applyTabooDelta(2, 'correct'), 3);
  assert.equal(applyTabooDelta(0, 'taboo'), 0);
  assert.equal(applyTabooDelta(3, 'taboo'), 2);
});

test('Spy questioning orders pair every player cleanly with no self-questions & Faster checks requiredLetter', () => {
  const orders = generateSpyQuestionOrders(SAMPLE_5_PLAYERS, 'animals');
  assert.equal(orders.length, SAMPLE_5_PLAYERS.length);
  const askers = new Set(orders.map((o) => o.askerId));
  const targets = new Set(orders.map((o) => o.targetId));
  assert.equal(askers.size, SAMPLE_5_PLAYERS.length);
  assert.equal(targets.size, SAMPLE_5_PLAYERS.length);
  for (const o of orders) {
    assert.notEqual(o.askerId, o.targetId);
    assert.ok(o.promptHint.length > 5);
  }

  const wrongLetter = validateFasterAnswer('أسد', [], 'ب');
  assert.equal(wrongLetter.ok, false);
  const rightLetter = validateFasterAnswer('أرنب', [], 'أ');
  assert.equal(rightLetter.ok, true);
});

test('Hangman engine handles Arabic normalization, wins, and 6-mistake tragedy states', () => {
  assert.ok(HANGMAN_WORDS.length >= 140, `Expected >= 140 Hangman words, got ${HANGMAN_WORDS.length}`);

  let winState = createHangmanState('أمل', 'شعور جميل');
  winState = guessHangmanLetter(winState, 'ا').nextState; // matches أ
  winState = guessHangmanLetter(winState, 'م').nextState;
  const finalWin = guessHangmanLetter(winState, 'ل');
  assert.equal(finalWin.outcome, 'correct');
  assert.equal(finalWin.nextState.status, 'won');

  let loseState = createHangmanState('قمر');
  const wrongChars = ['ب', 'ت', 'ث', 'ج', 'ح', 'خ'];
  for (const ch of wrongChars) {
    loseState = guessHangmanLetter(loseState, ch).nextState;
  }
  assert.equal(loseState.wrongAttempts, MAX_HANGMAN_ATTEMPTS);
  assert.equal(loseState.status, 'tragedy');
});

test('Autobees Complete validates starting letter and scores 10 unique / 5 shared / 0 invalid + overrides', () => {
  assert.equal(DEFAULT_BUS_CATEGORY_IDS.length, 6);
  assert.ok(BUS_CATEGORIES.length >= 9);

  const letter = pickBusLetter(['أ', 'ب']);
  assert.ok(letter.length === 1);

  assert.equal(validateBusEntry('أسد', 'أ').valid, true);
  assert.equal(validateBusEntry('بطيخ', 'أ').valid, false);
  assert.equal(validateBusEntry('ا', 'أ').valid, false);

  const scored = scoreBusRound(
    {
      p1: { boy: 'أحمد', girl: 'أميرة', animal: 'أسد', plant: 'بصل' },
      p2: { boy: 'أحمد', girl: 'أمل', animal: '', plant: 'أناناس' },
    },
    ['boy', 'girl', 'animal', 'plant'],
    'أ'
  );
  // boy: both أحمد -> 5 each
  assert.equal(scored.cellsByPlayer.p1.boy.points, 5);
  assert.equal(scored.cellsByPlayer.p2.boy.points, 5);
  // girl: أميرة vs أمل -> 10 each
  assert.equal(scored.cellsByPlayer.p1.girl.points, 10);
  assert.equal(scored.cellsByPlayer.p2.girl.points, 10);
  // animal: p1 أسد -> 10, p2 empty -> 0
  assert.equal(scored.cellsByPlayer.p1.animal.points, 10);
  assert.equal(scored.cellsByPlayer.p2.animal.points, 0);
  // plant: p1 wrong letter بصل -> 0, p2 أناناس -> 10
  assert.equal(scored.cellsByPlayer.p1.plant.points, 0);
  assert.equal(scored.cellsByPlayer.p2.plant.points, 10);
  assert.equal(scored.roundTotalsByPlayer.p1, 25);
  assert.equal(scored.roundTotalsByPlayer.p2, 25);

  // Host override accepts p1.plant (or rejects p2.girl)
  const overridden = scoreBusRound(
    {
      p1: { boy: 'أحمد' },
      p2: { boy: 'أحمد' },
    },
    ['boy'],
    'أ',
    { 'p2::boy': false }
  );
  assert.equal(overridden.cellsByPlayer.p1.boy.points, 10);
  assert.equal(overridden.cellsByPlayer.p2.boy.points, 0);
});

test('Mafia Night resolves doctor saves, day votes, and victory conditions accurately, and Pictionary dataset is populated', () => {
  const roster = assignMafiaRoles(SAMPLE_5_PLAYERS);
  assert.equal(roster.filter((r) => r.role === 'مافيا').length, 1);
  assert.equal(roster.filter((r) => r.role === 'دكتور').length, 1);
  assert.equal(roster.filter((r) => r.role === 'محقق').length, 1);

  const victim = roster.find((r) => r.role === 'مواطن')!;
  const savedNight = resolveMafiaNight(roster, victim.playerId, victim.playerId);
  assert.equal(savedNight.wasSavedByDoctor, true);
  assert.equal(savedNight.eliminatedPlayerId, null);

  const fatalNight = resolveMafiaNight(roster, victim.playerId, null);
  assert.equal(fatalNight.eliminatedPlayerId, victim.playerId);

  const mafia = roster.find((r) => r.role === 'مافيا')!;
  const dayRes = tallyMafiaDayVotes(
    { p1: mafia.playerId, p2: mafia.playerId, p3: mafia.playerId },
    roster
  );
  assert.equal(dayRes.eliminatedId, mafia.playerId);

  const afterMafiaOut = roster.map((r) =>
    r.playerId === mafia.playerId ? { ...r, alive: false } : r
  );
  assert.equal(checkMafiaWinner(afterMafiaOut), 'village');

  assert.ok(PICTIONARY_WORDS.length >= 100, `Expected >= 100 Pictionary words, got ${PICTIONARY_WORDS.length}`);
  assert.equal(new Set(PICTIONARY_WORDS.map((w) => w.id)).size, PICTIONARY_WORDS.length);
});


