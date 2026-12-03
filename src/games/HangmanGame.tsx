import { Eye, EyeOff, HeartCrack, Lightbulb, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { GameTopBar } from '../components/GameTopBar';
import { NonIntrusiveSponsorBar } from '../components/NonIntrusiveSponsorBar';
import { PlayerRosterEditor } from '../components/PlayerRosterEditor';
import {
  HANGMAN_CATEGORIES,
  HANGMAN_WORDS,
  HangmanCategoryId,
} from '../data/hangmanWords';
import { pickUnusedItem } from '../engine/extraGamesEngine';
import {
  ARABIC_KEYBOARD_ROWS,
  createHangmanState,
  guessHangmanLetter,
  HangmanState,
  isCharRevealed,
  MAX_HANGMAN_ATTEMPTS,
  normalizeHangmanChar,
} from '../engine/hangmanEngine';
import { Player } from '../engine/storage';
import { soundFx } from '../utils/sound';

type HangmanPhase = 'setup' | 'playing';
type HangmanSourceMode = 'categories' | 'custom_secret';

interface HangmanGameProps {
  players: Player[];
  onChangePlayers: (players: Player[]) => void;
  onRecordHistory: (summary: string) => void;
  onBackHome: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  supporterAdFree: boolean;
  onOpenSupport: () => void;
}

function GallowsScene({
  wrongAttempts,
  isTragedy,
}: {
  wrongAttempts: number;
  isTragedy: boolean;
}) {
  return (
    <div
      className={`relative rounded-3xl overflow-hidden border transition-all duration-700 ${
        isTragedy
          ? 'bg-gradient-to-b from-[#08090F] via-[#130D14] to-[#07090D] border-rose-500/40 shadow-[0_0_50px_rgba(225,29,72,0.22)]'
          : 'bg-[#0D111A] border-white/10'
      }`}
    >
      {/* Dramatic Rain / Sad Atmosphere on Tragedy */}
      {isTragedy && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute inset-0 bg-radial from-transparent via-black/35 to-black/80" />
          <svg
            viewBox="0 0 320 220"
            className="w-full h-full opacity-45 animate-pulse"
            preserveAspectRatio="none"
          >
            {[28, 64, 98, 134, 172, 210, 246, 282].map((x, idx) => (
              <line
                key={x}
                x1={x}
                y1={10 + (idx % 3) * 18}
                x2={x - 10}
                y2={54 + (idx % 3) * 18}
                stroke="#94A3B8"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeOpacity="0.55"
              />
            ))}
          </svg>
        </div>
      )}

      <svg
        viewBox="0 0 260 210"
        className="w-full max-w-[260px] h-48 sm:h-56 mx-auto relative z-10"
        aria-label={`رسم المشنقة - أخطاء ${wrongAttempts} من ${MAX_HANGMAN_ATTEMPTS}`}
      >
        {/* Wooden Base & Frame */}
        <line x1="26" y1="194" x2="140" y2="194" stroke="#78716C" strokeWidth="7" strokeLinecap="round" />
        <line x1="60" y1="194" x2="60" y2="24" stroke="#A8A29E" strokeWidth="6" strokeLinecap="round" />
        <line x1="60" y1="24" x2="176" y2="24" stroke="#A8A29E" strokeWidth="6" strokeLinecap="round" />
        <line x1="60" y1="54" x2="90" y2="24" stroke="#78716C" strokeWidth="4" strokeLinecap="round" />

        {/* Hanging Assembly (tilts & sways slowly when tragedy hits) */}
        <g
          className={isTragedy ? 'origin-[176px_24px] transition-transform duration-1000' : ''}
          style={isTragedy ? { transform: 'rotate(2.5deg)' } : undefined}
        >
          {/* Rope */}
          <line
            x1="176"
            y1="24"
            x2="176"
            y2="54"
            stroke={isTragedy ? '#E11D48' : '#F59E0B'}
            strokeWidth="3.5"
            strokeLinecap="round"
          />

          {/* 1. Head */}
          {wrongAttempts >= 1 && (
            <g>
              <circle
                cx="176"
                cy="72"
                r="17"
                fill={isTragedy ? '#1E1B24' : '#0F172A'}
                stroke={isTragedy ? '#FB7185' : '#F8FAFC'}
                strokeWidth="3.5"
              />
              {isTragedy ? (
                <>
                  {/* Sad X eyes + frown + tear drop */}
                  <path d="M168 67 L173 72 M173 67 L168 72" stroke="#FB7185" strokeWidth="2" strokeLinecap="round" />
                  <path d="M179 67 L184 72 M184 67 L179 72" stroke="#FB7185" strokeWidth="2" strokeLinecap="round" />
                  <path d="M170 81 Q176 76 182 81" fill="none" stroke="#FB7185" strokeWidth="2" strokeLinecap="round" />
                  <circle cx="167" cy="77" r="1.8" fill="#38BDF8" />
                </>
              ) : (
                <>
                  <circle cx="170" cy="69" r="1.8" fill="#94A3B8" />
                  <circle cx="182" cy="69" r="1.8" fill="#94A3B8" />
                </>
              )}
            </g>
          )}

          {/* 2. Torso */}
          {wrongAttempts >= 2 && (
            <line
              x1="176"
              y1="89"
              x2="176"
              y2="136"
              stroke={isTragedy ? '#FB7185' : '#F8FAFC'}
              strokeWidth="4"
              strokeLinecap="round"
            />
          )}

          {/* 3. Right Arm */}
          {wrongAttempts >= 3 && (
            <line
              x1="176"
              y1="100"
              x2={isTragedy ? '164' : '152'}
              y2={isTragedy ? '126' : '118'}
              stroke={isTragedy ? '#FB7185' : '#F8FAFC'}
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          )}

          {/* 4. Left Arm */}
          {wrongAttempts >= 4 && (
            <line
              x1="176"
              y1="100"
              x2={isTragedy ? '188' : '200'}
              y2={isTragedy ? '126' : '118'}
              stroke={isTragedy ? '#FB7185' : '#F8FAFC'}
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          )}

          {/* 5. Right Leg */}
          {wrongAttempts >= 5 && (
            <line
              x1="176"
              y1="136"
              x2={isTragedy ? '166' : '158'}
              y2="170"
              stroke={isTragedy ? '#FB7185' : '#F8FAFC'}
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          )}

          {/* 6. Left Leg (Final Straw!) */}
          {wrongAttempts >= 6 && (
            <line
              x1="176"
              y1="136"
              x2={isTragedy ? '186' : '194'}
              y2="170"
              stroke={isTragedy ? '#FB7185' : '#F8FAFC'}
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          )}
        </g>
      </svg>
    </div>
  );
}

export function HangmanGame({
  players,
  onChangePlayers,
  onRecordHistory,
  onBackHome,
  soundEnabled,
  onToggleSound,
  supporterAdFree,
  onOpenSupport,
}: HangmanGameProps) {
  const [phase, setPhase] = useState<HangmanPhase>('setup');
  const [sourceMode, setSourceMode] = useState<HangmanSourceMode>('categories');
  const [categoryId, setCategoryId] = useState<HangmanCategoryId>('all');
  const [usedWordIds, setUsedWordIds] = useState<string[]>([]);

  const [secretWordInput, setSecretWordInput] = useState<string>('');
  const [secretClueInput, setSecretClueInput] = useState<string>('');
  const [showSecretInput, setShowSecretInput] = useState<boolean>(false);
  const [setupError, setSetupError] = useState<string>('');

  const [guesserIndex, setGuesserIndex] = useState<number>(0);
  const [showClue, setShowClue] = useState<boolean>(false);
  const [gameState, setGameState] = useState<HangmanState | null>(null);
  const [scores, setScores] = useState<Record<string, number>>({});

  const startBuiltInRound = () => {
    setSetupError('');
    const pool =
      categoryId === 'all'
        ? HANGMAN_WORDS
        : HANGMAN_WORDS.filter((w) => w.categoryId === categoryId);
    const { item, nextUsedIds } = pickUnusedItem(pool, usedWordIds);
    setUsedWordIds(nextUsedIds);
    soundFx.playWhoosh();
    setGameState(createHangmanState(item.word, item.clue));
    setShowClue(false);
    setPhase('playing');
  };

  const handleStartCustomSecret = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = secretWordInput.trim();
    if (trimmed.length < 2) {
      setSetupError('اكتب كلمة سرية من حرفين على الأقل عشان صحابك يخمنوها.');
      return;
    }
    setSetupError('');
    soundFx.playWhoosh();
    setGameState(createHangmanState(trimmed, secretClueInput.trim()));
    setSecretWordInput('');
    setSecretClueInput('');
    setShowClue(false);
    setPhase('playing');
  };

  const currentPlayer = players[guesserIndex % Math.max(1, players.length)];

  const handleKeyPress = (letter: string) => {
    if (!gameState || gameState.status !== 'playing') return;
    const { nextState, outcome } = guessHangmanLetter(gameState, letter);
    if (outcome === 'ignored') return;

    setGameState(nextState);

    if (nextState.status === 'won') {
      soundFx.playVictory();
      if (currentPlayer) {
        setScores((prev) => ({
          ...prev,
          [currentPlayer.id]: (prev[currentPlayer.id] ?? 0) + 1,
        }));
      }
      onRecordHistory(`المشنقة: قدروا ينقذوا الرجل ويخمنوا كلمة "${nextState.targetWord}"!`);
    } else if (nextState.status === 'tragedy') {
      soundFx.playHangmanTragedy();
      onRecordHistory(`المشنقة: خلصت المحاولات واتنفذ الحكم! الكلمة كانت "${nextState.targetWord}"`);
    } else if (outcome === 'correct') {
      soundFx.playLetterCorrect();
    } else {
      soundFx.playSuspicion();
      if (players.length > 1) {
        setGuesserIndex((prev) => (prev + 1) % players.length);
      }
    }
  };

  const renderWordTiles = (state: HangmanState) => {
    const words = state.targetWord.split(/\s+/).filter(Boolean);
    const isTragedy = state.status === 'tragedy';
    return (
      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3 py-2" dir="rtl">
        {words.map((word, wIdx) => (
          <div key={`${word}_${wIdx}`} className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
            {Array.from(word).map((ch, cIdx) => {
              const revealed = isCharRevealed(ch, state.guessedNormalizedLetters);
              const showMissedLetter = !revealed && isTragedy;
              return (
                <div
                  key={`${wIdx}_${cIdx}`}
                  className={`w-9 h-11 sm:w-11 sm:h-13 rounded-xl border-b-2 flex items-center justify-center font-display text-xl sm:text-2xl font-extrabold ${
                    revealed
                      ? 'bg-emerald-500/20 border-emerald-400 text-white'
                      : showMissedLetter
                      ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                      : 'bg-[#0D111A] border-slate-500/60 text-transparent'
                  }`}
                >
                  {revealed || showMissedLetter ? ch : '؟'}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#0A0D14] text-slate-100 flex flex-col">
      <GameTopBar
        title="المشنقة"
        subtitle={`لعبة الورق الكلاسيكية · ${HANGMAN_WORDS.length} كلمة وأمثلة`}
        onBackHome={onBackHome}
        soundEnabled={soundEnabled}
        onToggleSound={onToggleSound}
      />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 sm:py-8 space-y-6">
        {phase === 'setup' && (
          <div className="space-y-6">
            <section className="bg-[#151B28] border border-white/10 rounded-3xl p-5 space-y-2">
              <h2 className="font-display text-xl font-extrabold text-rose-400">
                انقذوه قبل آخر محاولة!
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                لعبة المشنقة اللي كنا بنلعبها زمان على الورق! خمنوا الحروف قبل ما تخلص الـ 6 محاولات وتكتمل المشنقة بمشهدها الحزين، أو واحد منكم يكتب كلمة سرية والباقي يحاول يكشفها.
              </p>
            </section>

            <PlayerRosterEditor
              players={players}
              onChangePlayers={onChangePlayers}
              minPlayers={1}
              maxPlayers={15}
              title="اللاعبون المشاركون"
            />

            <section className="bg-[#151B28] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setSourceMode('categories');
                    setSetupError('');
                  }}
                  className={`min-h-[46px] px-3 rounded-xl text-xs sm:text-sm font-bold border transition-colors ${
                    sourceMode === 'categories'
                      ? 'bg-rose-500/20 border-rose-400 text-white'
                      : 'bg-[#0D111A] border-white/10 text-slate-300'
                  }`}
                >
                  كلمات جاهزة مصنّفة
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setSourceMode('custom_secret');
                    setSetupError('');
                  }}
                  className={`min-h-[46px] px-3 rounded-xl text-xs sm:text-sm font-bold border transition-colors ${
                    sourceMode === 'custom_secret'
                      ? 'bg-amber-500/20 border-amber-400 text-white'
                      : 'bg-[#0D111A] border-white/10 text-slate-300'
                  }`}
                >
                  كلمة سرية من لاعب
                </button>
              </div>

              {sourceMode === 'categories' ? (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <span className="block text-xs font-bold text-slate-400">اختار التصنيف:</span>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playClick();
                          setCategoryId('all');
                        }}
                        className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold border whitespace-nowrap ${
                          categoryId === 'all'
                            ? 'bg-rose-500 text-white border-rose-400'
                            : 'bg-[#0D111A] border-white/10 text-slate-300'
                        }`}
                      >
                        كوكتيل ({HANGMAN_WORDS.length})
                      </button>
                      {HANGMAN_CATEGORIES.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            soundFx.playClick();
                            setCategoryId(cat.id);
                          }}
                          className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold border whitespace-nowrap ${
                            categoryId === cat.id
                              ? 'bg-rose-500 text-white border-rose-400'
                              : 'bg-[#0D111A] border-white/10 text-slate-300'
                          }`}
                        >
                          {cat.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={startBuiltInRound}
                    className="w-full min-h-[54px] rounded-2xl bg-rose-500 hover:bg-rose-400 text-white font-extrabold text-base sm:text-lg flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
                  >
                    <Play className="w-5 h-5" aria-hidden="true" />
                    <span>ابدأ جولة المشنقة</span>
                  </button>
                </div>
              ) : (
                <form onSubmit={handleStartCustomSecret} className="space-y-3">
                  <div>
                    <label htmlFor="hangman-secret-input" className="block text-xs font-bold text-slate-300 mb-1.5">
                      اكتب الكلمة السرية من غير ما صحابك يشوفوها:
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="hangman-secret-input"
                        type={showSecretInput ? 'text' : 'password'}
                        value={secretWordInput}
                        onChange={(e) => {
                          setSecretWordInput(e.target.value);
                          if (setupError) setSetupError('');
                        }}
                        placeholder="مثلاً: فطير مشلتت أو الإسكندرية"
                        className="flex-1 min-h-[46px] px-3.5 rounded-xl bg-[#0D111A] border border-white/15 text-white text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSecretInput((v) => !v)}
                        aria-label={showSecretInput ? 'إخفاء الكلمة' : 'إظهار الكلمة'}
                        className="min-h-[46px] min-w-[46px] rounded-xl bg-white/5 border border-white/15 flex items-center justify-center text-slate-300"
                      >
                        {showSecretInput ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="hangman-clue-input" className="block text-xs font-bold text-slate-400 mb-1.5">
                      تلميح اختياري يظهر لو احتاجوه:
                    </label>
                    <input
                      id="hangman-clue-input"
                      type="text"
                      value={secretClueInput}
                      onChange={(e) => setSecretClueInput(e.target.value)}
                      placeholder="مثلاً: أكلة شعبية أو مكان مشهور..."
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0D111A] border border-white/15 text-white text-sm"
                    />
                  </div>

                  {setupError && (
                    <p role="alert" className="text-xs text-rose-400 font-semibold">
                      {setupError}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="w-full min-h-[54px] rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-base flex items-center justify-center gap-2"
                  >
                    <Play className="w-5 h-5" aria-hidden="true" />
                    <span>اخفي الكلمة وابدأ التحدي</span>
                  </button>
                </form>
              )}
            </section>
          </div>
        )}

        {phase === 'playing' && gameState && (
          <div className="space-y-5">
            {/* HUD */}
            <section className="bg-[#151B28] border border-white/10 rounded-2xl px-4 py-3 flex items-center justify-between gap-2 flex-wrap">
              <div className="text-xs sm:text-sm text-slate-300">
                دور التخمين:{' '}
                <strong className="text-amber-400">{currentPlayer?.name ?? 'اللاعب'}</strong>
              </div>
              <div className="flex items-center gap-3 text-xs font-bold tabular-nums">
                <span
                  className={`px-3 py-1 rounded-lg border ${
                    gameState.wrongAttempts >= 4
                      ? 'bg-rose-500/20 border-rose-400/50 text-rose-300'
                      : 'bg-[#0D111A] border-white/10 text-slate-200'
                  }`}
                >
                  الأخطاء: {gameState.wrongAttempts} / {gameState.maxAttempts}
                </span>
              </div>
            </section>

            {/* Gallows Visual + Sad Tragedy Banner */}
            <GallowsScene
              wrongAttempts={gameState.wrongAttempts}
              isTragedy={gameState.status === 'tragedy'}
            />

            {gameState.status === 'tragedy' && (
              <section
                role="status"
                className="bg-gradient-to-b from-rose-950/75 via-[#17111C] to-[#121622] border border-rose-500/45 rounded-3xl p-5 sm:p-6 text-center space-y-3 shadow-2xl"
              >
                <div className="w-12 h-12 rounded-2xl bg-rose-500/20 text-rose-300 flex items-center justify-center mx-auto">
                  <HeartCrack className="w-7 h-7" aria-hidden="true" />
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-rose-300">
                  تم تنفيذ الحكم... رحل ولم يكتمل الإنقاذ!
                </h2>
                <p className="text-xs sm:text-sm text-slate-300">
                  المطر ينهمر والوقت نفد... الكلمة السرية كانت:
                </p>
                <div className="font-display text-2xl sm:text-3xl font-extrabold text-amber-300">
                  {gameState.targetWord}
                </div>
              </section>
            )}

            {gameState.status === 'won' && (
              <section
                role="status"
                className="bg-emerald-500/15 border border-emerald-400/40 rounded-3xl p-5 text-center space-y-2"
              >
                <Sparkles className="w-9 h-9 text-emerald-400 mx-auto" aria-hidden="true" />
                <h2 className="font-display text-2xl font-extrabold text-emerald-300">
                  عاش يا أبطال! أنقذتوه في الوقت المناسب
                </h2>
                <p className="text-xs text-slate-200">
                  {currentPlayer ? `الضربة القاضية كانت من ${currentPlayer.name}!` : 'كشفتوا الكلمة بالكامل!'}
                </p>
              </section>
            )}

            {/* Word Letters Grid */}
            <section className="bg-[#151B28] border border-white/10 rounded-3xl p-4 sm:p-6 space-y-4">
              {renderWordTiles(gameState)}

              {gameState.clue && gameState.status === 'playing' && (
                <div className="text-center pt-1">
                  {!showClue ? (
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        setShowClue(true);
                      }}
                      className="min-h-[38px] px-4 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-400/25 text-xs font-bold text-amber-300 inline-flex items-center gap-1.5"
                    >
                      <Lightbulb className="w-4 h-4" aria-hidden="true" />
                      <span>عرض التلميح</span>
                    </button>
                  ) : (
                    <p className="text-xs sm:text-sm text-amber-200 bg-amber-500/10 border border-amber-400/25 rounded-xl px-3.5 py-2 inline-block">
                      تلميح: {gameState.clue}
                    </p>
                  )}
                </div>
              )}
            </section>

            {/* Touch Arabic Keyboard or End Actions */}
            {gameState.status === 'playing' ? (
              <section
                aria-label="لوحة الحروف العربية"
                className="bg-[#151B28] border border-white/10 rounded-3xl p-3 sm:p-4 space-y-2"
              >
                {ARABIC_KEYBOARD_ROWS.map((row, rowIdx) => (
                  <div key={rowIdx} className="flex items-center justify-center gap-1.5 sm:gap-2">
                    {row.map((letter) => {
                      const norm = normalizeHangmanChar(letter);
                      const alreadyTried = gameState.guessedNormalizedLetters.includes(norm);
                      const matched =
                        alreadyTried &&
                        Array.from(gameState.targetWord).some(
                          (ch) => normalizeHangmanChar(ch) === norm
                        );
                      return (
                        <button
                          key={letter}
                          type="button"
                          disabled={alreadyTried}
                          onClick={() => handleKeyPress(letter)}
                          className={`flex-1 min-h-[46px] max-w-[44px] rounded-xl font-display font-bold text-base sm:text-lg border transition-all active:scale-95 ${
                            matched
                              ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                              : alreadyTried
                              ? 'bg-[#090C12] border-white/5 text-slate-600 line-through opacity-50'
                              : 'bg-[#0D111A] hover:bg-white/10 border-white/15 text-white'
                          }`}
                        >
                          {letter}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </section>
            ) : (
              <div className="space-y-4">
                {players.length > 1 && (
                  <section className="bg-[#151B28] border border-white/10 rounded-2xl p-4 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                      <Trophy className="w-4 h-4 text-amber-400" aria-hidden="true" />
                      <span>نقاط الإنقاذ</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {players.map((p) => (
                        <div
                          key={p.id}
                          className="bg-[#0D111A] border border-white/10 rounded-xl px-3 py-2 flex items-center justify-between text-xs"
                        >
                          <span className="truncate font-semibold text-slate-200">{p.name}</span>
                          <span className="tabular-nums font-bold text-emerald-400 whitespace-nowrap">
                            {scores[p.id] ?? 0}
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (sourceMode === 'categories') {
                        startBuiltInRound();
                      } else {
                        setPhase('setup');
                      }
                    }}
                    className="min-h-[52px] rounded-2xl bg-rose-500 hover:bg-rose-400 text-white font-extrabold text-base flex items-center justify-center gap-2"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    <span>{sourceMode === 'categories' ? 'كلمة جديدة' : 'كتابة كلمة جديدة'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhase('setup')}
                    className="min-h-[52px] rounded-2xl bg-white/5 hover:bg-white/10 border border-white/15 text-white font-bold text-base"
                  >
                    تغيير التصنيف أو الوضع
                  </button>
                </div>

                <NonIntrusiveSponsorBar
                  supporterAdFree={supporterAdFree}
                  onOpenSupport={onOpenSupport}
                  variant="round_end"
                />
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
