import { ArrowLeftRight, Flame, Play, RotateCcw, Shuffle, Trophy } from 'lucide-react';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { GameTopBar } from '../components/GameTopBar';
import { PlayerRosterEditor } from '../components/PlayerRosterEditor';
import { FASTER_CATEGORIES, FasterCategory } from '../data/fasterCategories';
import {
  computeFasterStandings,
  FasterGameMode,
  generateSecretBombDurationMs,
  pickRandomArabicLetter,
  shouldRotateLetter,
  validateFasterAnswer,
} from '../engine/fasterEngine';
import { Player } from '../engine/storage';
import { soundFx } from '../utils/sound';

type FasterPhase = 'setup' | 'ready' | 'playing' | 'exploded' | 'rankings';

interface FasterGameProps {
  players: Player[];
  onChangePlayers: (players: Player[]) => void;
  onRecordHistory: (summary: string) => void;
  onBackHome: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
}

const MODE_OPTIONS: { id: FasterGameMode; title: string; desc: string }[] = [
  { id: 'classic', title: 'كلاسيكي بحرف ثابت', desc: 'كلمة في الموضوع تبدأ بنفس الحرف' },
  { id: 'rotating_letter', title: 'حرف متغير كل دورين', desc: 'الحرف يتبدل أوتوماتيك كل مرتين تمرير' },
  { id: 'free_category', title: 'موضوع مفتوح (بدون حرف)', desc: 'سرعة قصوى: أي كلمة في الموضوع بدون تكرار' },
];

function CartoonBombVisual({ exploded }: { exploded: boolean }) {
  return (
    <div className="relative w-44 h-44 sm:w-52 sm:h-52 mx-auto flex items-center justify-center">
      {!exploded ? (
        <svg
          viewBox="0 0 200 200"
          className="w-full h-full animate-bomb-pulse drop-shadow-[0_14px_24px_rgba(249,115,22,0.22)]"
          aria-hidden="true"
        >
          <path
            d="M 122 52 Q 145 24 166 36"
            fill="none"
            stroke="#D97706"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <g className="animate-fuse-spark origin-[168px_36px]">
            <polygon
              points="168,14 174,29 190,29 177,39 182,54 168,44 154,54 159,39 146,29 162,29"
              fill="#FBBF24"
            />
            <circle cx="168" cy="36" r="7" fill="#F97316" />
          </g>
          <rect x="85" y="42" width="38" height="22" rx="6" fill="#334155" stroke="#64748B" strokeWidth="3" />
          <circle cx="96" cy="122" r="64" fill="#1E293B" stroke="#475569" strokeWidth="4" />
          <ellipse cx="72" cy="96" rx="18" ry="11" transform="rotate(-32 72 96)" fill="#38BDF8" fillOpacity="0.22" />
          <circle cx="78" cy="120" r="8" fill="#F8FAFC" />
          <circle cx="114" cy="120" r="8" fill="#F8FAFC" />
          <circle cx="80" cy="120" r="4" fill="#0F172A" />
          <circle cx="116" cy="120" r="4" fill="#0F172A" />
          <path
            d="M 80 142 Q 96 153 114 140"
            fill="none"
            stroke="#F97316"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </svg>
      ) : (
        <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
          <polygon
            points="100,10 120,58 172,38 148,86 194,110 144,128 164,178 114,152 88,194 76,144 24,158 52,114 12,88 64,74 44,24 90,56"
            fill="#F97316"
            stroke="#FDE047"
            strokeWidth="5"
          />
          <circle cx="100" cy="105" r="34" fill="#FEF08A" />
        </svg>
      )}
    </div>
  );
}

export function FasterGame({
  players,
  onChangePlayers,
  onRecordHistory,
  onBackHome,
  soundEnabled,
  onToggleSound,
}: FasterGameProps) {
  const [phase, setPhase] = useState<FasterPhase>('setup');
  const [gameMode, setGameMode] = useState<FasterGameMode>('classic');
  const [selectedCategory, setSelectedCategory] = useState<FasterCategory>(FASTER_CATEGORIES[0]);
  const [currentLetter, setCurrentLetter] = useState<string>('أ');
  const [usedLetters, setUsedLetters] = useState<string[]>([]);

  const [holderIndex, setHolderIndex] = useState<number>(0);
  const [passCount, setPassCount] = useState<number>(0);
  const [lossPoints, setLossPoints] = useState<Record<string, number>>({});
  const [loserPlayer, setLoserPlayer] = useState<Player | null>(null);

  const [spokenInput, setSpokenInput] = useState<string>('');
  const [usedAnswers, setUsedAnswers] = useState<string[]>([]);
  const [answerError, setAnswerError] = useState<string>('');
  const [roundNumber, setRoundNumber] = useState<number>(1);

  const holderIndexRef = useRef<number>(0);
  const playersRef = useRef<Player[]>(players);
  const currentLetterRef = useRef<string>(currentLetter);
  const selectedCategoryRef = useRef<FasterCategory>(selectedCategory);
  const gameModeRef = useRef<FasterGameMode>(gameMode);
  const bombTimeoutRef = useRef<number | null>(null);
  const tickIntervalRef = useRef<number | null>(null);

  useEffect(() => {
    holderIndexRef.current = holderIndex;
  }, [holderIndex]);

  useEffect(() => {
    playersRef.current = players;
  }, [players]);

  useEffect(() => {
    currentLetterRef.current = currentLetter;
  }, [currentLetter]);

  useEffect(() => {
    selectedCategoryRef.current = selectedCategory;
  }, [selectedCategory]);

  useEffect(() => {
    gameModeRef.current = gameMode;
  }, [gameMode]);

  const clearAllTimers = () => {
    if (bombTimeoutRef.current !== null) {
      window.clearTimeout(bombTimeoutRef.current);
      bombTimeoutRef.current = null;
    }
    if (tickIntervalRef.current !== null) {
      window.clearInterval(tickIntervalRef.current);
      tickIntervalRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearAllTimers();
  }, []);

  const isValidCount = players.length >= 2 && players.length <= 15;

  const prepareRound = (nextRoundNum = 1, keepStandings = false, pickRandomCat = false) => {
    if (!isValidCount) return;
    clearAllTimers();
    soundFx.playWhoosh();

    if (!keepStandings) {
      const initial: Record<string, number> = {};
      players.forEach((p) => {
        initial[p.id] = 0;
      });
      setLossPoints(initial);
    }

    if (pickRandomCat) {
      const randCat = FASTER_CATEGORIES[Math.floor(Math.random() * FASTER_CATEGORIES.length)];
      setSelectedCategory(randCat);
    }

    const letter = pickRandomArabicLetter(usedLetters);
    setCurrentLetter(letter);
    setUsedLetters((prev) => [...prev.slice(-20), letter]);
    setUsedAnswers([]);
    setSpokenInput('');
    setAnswerError('');
    setLoserPlayer(null);
    setHolderIndex(0);
    setPassCount(0);
    holderIndexRef.current = 0;
    setRoundNumber(nextRoundNum);
    setPhase('ready');
  };

  const startBombTimer = () => {
    clearAllTimers();
    soundFx.playReveal();
    setPhase('playing');

    // Strictly hidden random timer between 1 and 3 minutes (never displayed to players)
    const secretDurationMs = generateSecretBombDurationMs();

    tickIntervalRef.current = window.setInterval(() => {
      soundFx.playTick();
    }, 1150);

    bombTimeoutRef.current = window.setTimeout(() => {
      clearAllTimers();
      soundFx.playBoom();
      const activePlayers = playersRef.current;
      const caughtPlayer = activePlayers[holderIndexRef.current % activePlayers.length] ?? activePlayers[0];
      setLoserPlayer(caughtPlayer ?? null);
      if (caughtPlayer) {
        setLossPoints((prev) => ({
          ...prev,
          [caughtPlayer.id]: (prev[caughtPlayer.id] ?? 0) + 1,
        }));
        const activeMode = gameModeRef.current;
        const modeTag =
          activeMode === 'free_category' ? 'موضوع مفتوح' : `حرف ${currentLetterRef.current}`;
        onRecordHistory(
          `أسرع (${selectedCategoryRef.current.name} · ${modeTag}): القنبلة انفجرت في إيد ${caughtPlayer.name}!`
        );
      }
      setPhase('exploded');
    }, secretDurationMs);
  };

  const passPhoneToNext = () => {
    const nextPass = passCount + 1;
    setPassCount(nextPass);

    if (shouldRotateLetter(nextPass, gameMode)) {
      const nextLetter = pickRandomArabicLetter([...usedLetters, currentLetter]);
      setCurrentLetter(nextLetter);
      setUsedLetters((prev) => [...prev.slice(-20), nextLetter]);
      soundFx.playMysteryClue();
    } else {
      soundFx.playWhoosh();
    }

    setAnswerError('');
    setSpokenInput('');
    const nextIdx = (holderIndex + 1) % players.length;
    setHolderIndex(nextIdx);
    holderIndexRef.current = nextIdx;
  };

  const handleCheckedAnswerPass = (e: FormEvent) => {
    e.preventDefault();
    const check = validateFasterAnswer(
      spokenInput,
      usedAnswers,
      gameMode !== 'free_category' ? currentLetter : undefined
    );
    if (!check.ok) {
      setAnswerError(check.reason ?? 'تأكد من الإجابة.');
      return;
    }
    setUsedAnswers((prev) => [...prev, check.normalized]);
    passPhoneToNext();
  };

  const currentHolder = players[holderIndex % Math.max(1, players.length)];
  const standings = computeFasterStandings(players, lossPoints);

  return (
    <div className="min-h-screen bg-[#0A0D14] text-slate-100 flex flex-col">
      <GameTopBar
        title="أسرع"
        subtitle={
          phase === 'playing'
            ? `${selectedCategory.name}${gameMode === 'free_category' ? ' · مفتوح' : ` · حرف ${currentLetter}`}`
            : '2–15 لاعب · 24 موضوع · 3 أوضاع'
        }
        onBackHome={() => {
          clearAllTimers();
          onBackHome();
        }}
        soundEnabled={soundEnabled}
        onToggleSound={onToggleSound}
      />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 sm:py-8 space-y-6">
        {phase === 'setup' && (
          <div className="space-y-6">
            <section className="bg-[#151B28] border border-white/10 rounded-3xl p-5 space-y-2">
              <h2 className="font-display text-xl font-extrabold text-orange-400">
                يلا نبدأ السهرة!
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                اختاروا موضوع من <strong className="text-white">24 موضوع</strong> ووضع اللعب المناسب، وجاوبوا ومرروا الموبايل بسرعة! <strong className="text-white">القنبلة بتنفجر في وقت مفاجئ بين دقيقة و3 دقايق من غير عداد ظاهر!</strong>
              </p>
            </section>

            <PlayerRosterEditor
              players={players}
              onChangePlayers={onChangePlayers}
              minPlayers={2}
              maxPlayers={15}
            />

            {/* Mode Selector */}
            <section className="bg-[#151B28] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-3">
              <h3 className="font-display font-bold text-base sm:text-lg text-white">
                وضع اللعب
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {MODE_OPTIONS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      setGameMode(m.id);
                    }}
                    className={`p-3.5 rounded-xl border text-right transition-colors ${
                      gameMode === m.id
                        ? 'bg-orange-500/15 border-orange-400 text-white'
                        : 'bg-[#0D111A] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="font-bold text-sm">{m.title}</div>
                    <div className="text-xs text-slate-400 mt-1">{m.desc}</div>
                  </button>
                ))}
              </div>
            </section>

            {/* 24 Categories */}
            <section className="bg-[#151B28] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display font-bold text-base sm:text-lg text-white">
                  اختاروا موضوع الجولة (24 موضوع)
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    const rand = FASTER_CATEGORIES[Math.floor(Math.random() * FASTER_CATEGORIES.length)];
                    setSelectedCategory(rand);
                  }}
                  className="min-h-[34px] px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-orange-300 flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>موضوع عشوائي</span>
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto pl-1">
                {FASTER_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      setSelectedCategory(cat);
                    }}
                    className={`p-3 rounded-xl border text-right transition-colors min-h-[48px] ${
                      selectedCategory.id === cat.id
                        ? 'bg-orange-500/15 border-orange-400 text-white'
                        : 'bg-[#0D111A] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="font-bold text-sm">{cat.name}</div>
                  </button>
                ))}
              </div>
            </section>

            <button
              type="button"
              disabled={!isValidCount}
              onClick={() => prepareRound(1, false)}
              className="w-full min-h-[54px] rounded-2xl bg-orange-500 hover:bg-orange-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-extrabold text-base sm:text-lg flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
            >
              <Play className="w-5 h-5" aria-hidden="true" />
              <span>تجهيز القنبلة وبدء الجولة</span>
            </button>
          </div>
        )}

        {phase === 'ready' && (
          <section className="bg-[#151B28] border border-orange-400/25 rounded-3xl p-6 sm:p-8 text-center space-y-6">
            <div className="text-xs text-slate-400 tabular-nums">
              الجولة رقم {roundNumber} · {selectedCategory.name}
            </div>

            {gameMode === 'free_category' ? (
              <div className="space-y-2">
                <p className="text-sm text-slate-300">الوضع المفتوح: قولوا أي كلمة من تصنيف:</p>
                <div className="py-4 px-6 rounded-3xl bg-orange-500/15 border-2 border-orange-400 inline-block">
                  <span className="font-display text-3xl sm:text-4xl font-extrabold text-orange-400">
                    {selectedCategory.name}
                  </span>
                </div>
                <p className="text-xs text-slate-400 pt-1">{selectedCategory.examplesHint}</p>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-sm text-slate-300">
                  قولوا اسم من تصنيف <strong className="text-white">{selectedCategory.name}</strong> يبدأ بحرف:
                </p>
                <div className="w-28 h-28 rounded-3xl bg-orange-500/15 border-2 border-orange-400 flex items-center justify-center mx-auto">
                  <span className="font-display text-6xl font-extrabold text-orange-400">
                    {currentLetter}
                  </span>
                </div>
                <p className="text-xs text-slate-400 pt-1">
                  {selectedCategory.examplesHint}
                  {gameMode === 'rotating_letter' ? ' · (الحرف بيتغير كل دورين!)' : ''}
                </p>
              </div>
            )}

            <div className="bg-[#0D111A] border border-white/10 rounded-2xl p-4 text-sm text-slate-300">
              الموبايل هيبدأ في إيد: <strong className="text-white">{currentHolder?.name}</strong>
            </div>

            <button
              type="button"
              onClick={startBombTimer}
              className="w-full min-h-[56px] rounded-2xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-extrabold text-lg flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
            >
              <Flame className="w-5 h-5" aria-hidden="true" />
              <span>ولّع الفتيل وابدأ اللعب!</span>
            </button>
          </section>
        )}

        {phase === 'playing' && currentHolder && (
          <section className="bg-[#151B28] border border-orange-400/30 rounded-3xl p-5 sm:p-8 text-center space-y-6">
            <div className="flex items-center justify-between text-xs sm:text-sm text-slate-300 pb-3 border-b border-white/10">
              <span>الموضوع: <strong className="text-white">{selectedCategory.name}</strong></span>
              {gameMode === 'free_category' ? (
                <span className="text-orange-400 font-bold">مفتوح بدون حرف</span>
              ) : (
                <span>الحرف: <strong className="text-orange-400 text-lg">{currentLetter}</strong></span>
              )}
            </div>

            <CartoonBombVisual exploded={false} />

            <div className="space-y-1">
              <p className="text-xs text-slate-400">الموبايل حاليًا في إيد:</p>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-amber-400">
                {currentHolder.name}
              </h2>
            </div>

            <button
              type="button"
              onClick={passPhoneToNext}
              className="w-full min-h-[64px] rounded-2xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-extrabold text-lg sm:text-xl flex items-center justify-center gap-2.5 shadow-lg shadow-orange-500/20 transition-transform active:scale-[0.96]"
            >
              <ArrowLeftRight className="w-6 h-6" aria-hidden="true" />
              <span>جاوبت · مرر الموبايل للي بعدك</span>
            </button>

            <form
              onSubmit={handleCheckedAnswerPass}
              className="pt-4 border-t border-white/10 space-y-2 text-right"
            >
              <label htmlFor="faster-answer-guard" className="block text-xs text-slate-400">
                تأكيد سريع لمنع تكرار الإجابات (اختياري):
              </label>
              <div className="flex gap-2">
                <input
                  id="faster-answer-guard"
                  type="text"
                  value={spokenInput}
                  onChange={(e) => {
                    setSpokenInput(e.target.value);
                    if (answerError) setAnswerError('');
                  }}
                  placeholder={
                    gameMode === 'free_category'
                      ? `اكتب كلمة من ${selectedCategory.name}...`
                      : `اكتب كلمة بحرف ${currentLetter}...`
                  }
                  className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#0D111A] border border-white/15 text-white text-sm"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-sm whitespace-nowrap"
                >
                  تأكيد وتمرير
                </button>
              </div>
              {answerError && (
                <p role="alert" className="text-xs text-rose-400 font-semibold">
                  {answerError}
                </p>
              )}
              {usedAnswers.length > 0 && (
                <p className="text-xs text-slate-400 tabular-nums">
                  إجابات مسجلة في الجولة: {usedAnswers.length}
                </p>
              )}
            </form>
          </section>
        )}

        {phase === 'exploded' && (
          <section className="bg-[#151B28] border border-rose-500/35 rounded-3xl p-6 sm:p-8 text-center space-y-6">
            <CartoonBombVisual exploded={true} />

            <div className="space-y-2">
              <p className="text-xs text-slate-400">الجولة خلصت.. القنبلة انفجرت!</p>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-rose-400">
                بوووم! راحت على {loserPlayer?.name}!
              </h2>
              <p className="text-sm text-slate-300">
                الموبايل كان في إيد <strong className="text-white">{loserPlayer?.name}</strong> لحظة الانفجار، واتحسبت عليه نقطة خسارة.
              </p>
            </div>

            <div className="bg-[#0D111A] border border-white/10 rounded-2xl p-4 space-y-2.5 text-right">
              <h3 className="text-xs font-bold text-slate-400">ترتيب اللاعبين الحالي (الأقل خسارة هو المتصدر):</h3>
              <ul className="space-y-2">
                {standings.map((s) => (
                  <li
                    key={s.playerId}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#151B28] border border-white/10 text-sm"
                  >
                    <span className="font-bold text-white tabular-nums">
                      #{s.rank} · {s.playerName}
                    </span>
                    <span className="tabular-nums font-bold text-orange-400 whitespace-nowrap">
                      {s.losses} نقطة خسارة
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => prepareRound(roundNumber + 1, true, true)}
                className="min-h-[52px] rounded-2xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-extrabold text-base flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>جولة جديدة بموضوع جديد</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFx.playVictory();
                  setPhase('rankings');
                }}
                className="min-h-[52px] rounded-2xl bg-white/10 hover:bg-white/15 text-white font-bold text-base flex items-center justify-center gap-2"
              >
                <Trophy className="w-4 h-4 text-amber-400" aria-hidden="true" />
                <span>إنهاء وعرض الترتيب</span>
              </button>
            </div>
          </section>
        )}

        {phase === 'rankings' && (
          <section className="bg-[#151B28] border border-amber-400/25 rounded-3xl p-6 sm:p-8 text-center space-y-6">
            <Trophy className="w-14 h-14 text-amber-400 mx-auto" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                الترتيب النهائي في أسرع
              </h2>
              <p className="text-sm text-slate-300">
                البطل صاحب أقل عدد من الانفجارات: <strong className="text-amber-400">{standings[0]?.playerName}</strong>!
              </p>
            </div>

            <ul className="space-y-2.5 text-right">
              {standings.map((s) => (
                <li
                  key={s.playerId}
                  className={`flex items-center justify-between px-4 py-3 rounded-xl border ${
                    s.rank === 1
                      ? 'bg-amber-500/15 border-amber-400/40'
                      : 'bg-[#0D111A] border-white/10'
                  }`}
                >
                  <span className="font-bold text-white tabular-nums">
                    المركز {s.rank}: {s.playerName}
                  </span>
                  <span className="tabular-nums font-bold text-orange-400 whitespace-nowrap">
                    {s.losses} خسارة
                  </span>
                </li>
              ))}
            </ul>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => prepareRound(1, false)}
                className="min-h-[50px] rounded-2xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-extrabold text-base"
              >
                لعب ماتش جديد من الأول
              </button>
              <button
                type="button"
                onClick={onBackHome}
                className="min-h-[50px] rounded-2xl bg-white/10 hover:bg-white/15 text-white font-bold text-base"
              >
                القائمة الرئيسية
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
