import {
  Check,
  Eraser,
  Palette,
  Play,
  RotateCcw,
  SkipForward,
  Timer,
  Trash2,
  Trophy,
  Undo2,
  Users,
} from 'lucide-react';
import { PointerEvent, useEffect, useRef, useState } from 'react';
import { GameTopBar } from '../components/GameTopBar';
import { NonIntrusiveSponsorBar } from '../components/NonIntrusiveSponsorBar';
import { PassPhonePrivacyGate } from '../components/PassPhonePrivacyGate';
import { PlayerRosterEditor } from '../components/PlayerRosterEditor';
import {
  PICTIONARY_CATEGORIES,
  PICTIONARY_WORDS,
  PictionaryCategoryId,
  PictionaryWordItem,
} from '../data/pictionaryWords';
import { CharadesTeam, pickUnusedItem, splitPlayersIntoTeams } from '../engine/extraGamesEngine';
import { Player } from '../engine/storage';
import { soundFx } from '../utils/sound';

type PictionaryPhase = 'setup' | 'artist_peek' | 'drawing' | 'turn_end';
type PlayMode = 'teams' | 'individual';

interface PictionaryGameProps {
  players: Player[];
  onChangePlayers: (players: Player[]) => void;
  onRecordHistory: (summary: string) => void;
  onBackHome: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  supporterAdFree: boolean;
  onOpenSupport: () => void;
}

const BRUSH_COLORS = [
  '#FFFFFF',
  '#FBBF24',
  '#38BDF8',
  '#34D399',
  '#FB7185',
  '#A78BFA',
];

const CANVAS_BG = '#0B0F18';

export function PictionaryGame({
  players,
  onChangePlayers,
  onRecordHistory,
  onBackHome,
  soundEnabled,
  onToggleSound,
  supporterAdFree,
  onOpenSupport,
}: PictionaryGameProps) {
  const [phase, setPhase] = useState<PictionaryPhase>('setup');
  const [playMode, setPlayMode] = useState<PlayMode>(players.length >= 4 ? 'teams' : 'individual');
  const [categoryId, setCategoryId] = useState<PictionaryCategoryId>('all');
  const [roundDuration, setRoundDuration] = useState<number>(60);

  const [teams, setTeams] = useState<[CharadesTeam, CharadesTeam]>(() => splitPlayersIntoTeams(players));
  const [scores, setScores] = useState<Record<string, number>>({});
  const [turnIndex, setTurnIndex] = useState<number>(0);

  const [usedIds, setUsedIds] = useState<string[]>([]);
  const [currentWord, setCurrentWord] = useState<PictionaryWordItem | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(60);
  const [turnPoints, setTurnPoints] = useState<number>(0);
  const [guessedWords, setGuessedWords] = useState<string[]>([]);

  const [brushColor, setBrushColor] = useState<string>(BRUSH_COLORS[0]);
  const [brushSize, setBrushSize] = useState<number>(5);
  const [isEraser, setIsEraser] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef<boolean>(false);
  const undoStackRef = useRef<ImageData[]>([]);

  const isValidCount = players.length >= 2 && players.length <= 15;
  const canUseTeams = players.length >= 4;
  const effectiveMode: PlayMode = canUseTeams ? playMode : 'individual';

  const drawNextWord = (used: string[]) => {
    const pool =
      categoryId === 'all'
        ? PICTIONARY_WORDS
        : PICTIONARY_WORDS.filter((w) => w.categoryId === categoryId);
    const { item, nextUsedIds } = pickUnusedItem(pool, used);
    setUsedIds(nextUsedIds);
    setCurrentWord(item);
  };

  const getCurrentArtist = (): { artistName: string; teamName?: string; scoreKey: string } => {
    if (effectiveMode === 'teams') {
      const team = teams[turnIndex % 2];
      const offset = Math.floor(turnIndex / 2) % Math.max(1, team.players.length);
      const artist = team.players[offset] ?? players[0];
      return { artistName: artist.name, teamName: team.name, scoreKey: team.id };
    }
    const artist = players[turnIndex % players.length] ?? players[0];
    return { artistName: artist.name, scoreKey: artist.id };
  };

  const resetCanvasSurface = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = CANVAS_BG;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    undoStackRef.current = [];
  };

  useEffect(() => {
    if (phase === 'drawing') {
      resetCanvasSurface();
    }
  }, [phase]);

  useEffect(() => {
    if (phase !== 'drawing') return;
    if (secondsLeft <= 0) {
      soundFx.playGavel();
      const artist = getCurrentArtist();
      onRecordHistory(`ارسم وخمّن: ${artist.teamName ?? artist.artistName} جاب ${turnPoints} نقطة`);
      setPhase('turn_end');
      return;
    }

    const t = window.setTimeout(() => {
      const next = secondsLeft - 1;
      if (next <= 8 && next > 0) soundFx.playTick(1.4);
      setSecondsLeft(next);
    }, 1000);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, secondsLeft]);

  const startSession = () => {
    if (!isValidCount) return;
    soundFx.playWhoosh();
    setTeams(splitPlayersIntoTeams(players));
    setScores({});
    setTurnIndex(0);
    setTurnPoints(0);
    setGuessedWords([]);
    setSecondsLeft(roundDuration);
    drawNextWord(usedIds);
    setPhase('artist_peek');
  };

  const getCanvasPoint = (e: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Save undo snapshot before stroke
    try {
      const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
      undoStackRef.current = [...undoStackRef.current.slice(-14), snap];
    } catch {
      // ignore if canvas snapshot unavailable
    }

    canvas.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const { x, y } = getCanvasPoint(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = isEraser ? CANVAS_BG : brushColor;
    ctx.lineWidth = isEraser ? brushSize * 3 : brushSize;
    ctx.lineTo(x + 0.1, y + 0.1);
    ctx.stroke();
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCanvasPoint(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    if (!canvas || undoStackRef.current.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const last = undoStackRef.current.pop();
    if (last) ctx.putImageData(last, 0, 0);
    soundFx.playClick();
  };

  const handleCorrectWord = () => {
    if (!currentWord) return;
    soundFx.playVictory();
    const artist = getCurrentArtist();
    setScores((prev) => ({
      ...prev,
      [artist.scoreKey]: (prev[artist.scoreKey] ?? 0) + 1,
    }));
    setTurnPoints((p) => p + 1);
    setGuessedWords((prev) => [...prev, currentWord.word]);
    resetCanvasSurface();
    drawNextWord(usedIds);
  };

  const handleSkipWord = () => {
    soundFx.playClick();
    resetCanvasSurface();
    drawNextWord(usedIds);
  };

  const handleNextTurn = () => {
    soundFx.playWhoosh();
    setTurnIndex((i) => i + 1);
    setTurnPoints(0);
    setGuessedWords([]);
    setSecondsLeft(roundDuration);
    drawNextWord(usedIds);
    setPhase('artist_peek');
  };

  const currentArtist = getCurrentArtist();

  return (
    <div className="min-h-screen bg-[#0A0D14] text-slate-100 flex flex-col">
      <GameTopBar
        title="ارسم وخمّن"
        subtitle={`لوحة رسم سريعة · ${PICTIONARY_WORDS.length} كلمة`}
        onBackHome={onBackHome}
        soundEnabled={soundEnabled}
        onToggleSound={onToggleSound}
      />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 sm:py-8 space-y-6">
        {phase === 'setup' && (
          <div className="space-y-6">
            <section className="bg-[#151B28] border border-white/10 rounded-3xl p-5 space-y-2">
              <h2 className="font-display text-xl font-extrabold text-pink-400">
                ارسم بصبعك وصحابك يخمنوا قبل الوقت!
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                الرسام بيشوف الكلمة سرًا ويمسك الموبايل يرسمها على اللوحة بدون حروف أو كلام، وفريقه يحاول يخمن أسرع ما يمكن!
              </p>
            </section>

            <PlayerRosterEditor
              players={players}
              onChangePlayers={onChangePlayers}
              minPlayers={2}
              maxPlayers={15}
              title="اللاعبون المشاركون"
            />

            <section className="bg-[#151B28] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!canUseTeams}
                  onClick={() => {
                    soundFx.playClick();
                    setPlayMode('teams');
                  }}
                  className={`min-h-[44px] px-3 rounded-xl text-xs sm:text-sm font-bold border ${
                    effectiveMode === 'teams'
                      ? 'bg-pink-500/20 border-pink-400 text-pink-200'
                      : 'bg-[#0D111A] border-white/10 text-slate-300 disabled:opacity-40'
                  }`}
                >
                  تحدي فريقين {canUseTeams ? '' : '(4+ لاعبين)'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setPlayMode('individual');
                  }}
                  className={`min-h-[44px] px-3 rounded-xl text-xs sm:text-sm font-bold border ${
                    effectiveMode === 'individual'
                      ? 'bg-pink-500/20 border-pink-400 text-pink-200'
                      : 'bg-[#0D111A] border-white/10 text-slate-300'
                  }`}
                >
                  أدوار فردية
                </button>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-bold text-slate-400">مدة الرسم:</span>
                <div className="grid grid-cols-3 gap-2">
                  {[45, 60, 90].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        setRoundDuration(sec);
                      }}
                      className={`min-h-[42px] rounded-xl text-xs sm:text-sm font-bold border tabular-nums ${
                        roundDuration === sec
                          ? 'bg-pink-500 text-white border-pink-400'
                          : 'bg-[#0D111A] border-white/10 text-slate-300'
                      }`}
                    >
                      {sec} ثانية
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-bold text-slate-400">التصنيف:</span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      setCategoryId('all');
                    }}
                    className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold border ${
                      categoryId === 'all'
                        ? 'bg-pink-500 text-white border-pink-400'
                        : 'bg-[#0D111A] border-white/10 text-slate-300'
                    }`}
                  >
                    كل التصنيفات
                  </button>
                  {PICTIONARY_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        setCategoryId(cat.id);
                      }}
                      className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold border ${
                        categoryId === cat.id
                          ? 'bg-pink-500 text-white border-pink-400'
                          : 'bg-[#0D111A] border-white/10 text-slate-300'
                      }`}
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            <button
              type="button"
              disabled={!isValidCount}
              onClick={startSession}
              className="w-full min-h-[54px] rounded-2xl bg-pink-500 hover:bg-pink-400 disabled:bg-slate-700 disabled:text-slate-400 text-white font-extrabold text-base sm:text-lg flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
            >
              <Play className="w-5 h-5" aria-hidden="true" />
              <span>ابدأ الرسم والتخمين</span>
            </button>
          </div>
        )}

        {phase === 'artist_peek' && currentWord && (
          <PassPhonePrivacyGate
            key={`draw_peek_${turnIndex}`}
            playerName={
              currentArtist.teamName
                ? `${currentArtist.artistName} (${currentArtist.teamName})`
                : currentArtist.artistName
            }
            playerIndex={turnIndex % players.length}
            totalPlayers={players.length}
            accentColorClass="bg-pink-500 hover:bg-pink-400 text-white"
            revealButtonLabel="أنا الرسام · اعرض الكلمة سرًا"
            hideButtonLabel="حفظتها! افتح لوحة الرسم والعداد"
            onCompletePlayer={() => {
              soundFx.playWhoosh();
              setPhase('drawing');
            }}
          >
            <div className="bg-[#0D111A] border border-pink-400/35 rounded-2xl p-6 text-center space-y-2">
              <div className="text-xs font-bold text-pink-300">الكلمة اللي هترسمها هي:</div>
              <div className="font-display text-3xl font-extrabold text-white">
                {currentWord.word}
              </div>
              <p className="text-xs text-slate-400 pt-1">
                ممنوع كتابة أي حروف أو أرقام على اللوحة — ارسم الشكل بس!
              </p>
            </div>
          </PassPhonePrivacyGate>
        )}

        {phase === 'drawing' && currentWord && (
          <section className="bg-[#151B28] border border-pink-400/30 rounded-3xl p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
              <div>
                <div className="text-xs text-slate-400">
                  الرسام: <strong className="text-white">{currentArtist.artistName}</strong>
                </div>
                <div className="text-sm font-extrabold text-pink-300">
                  الكلمة: {currentWord.word} · <span className="text-emerald-400 tabular-nums">نقاط: {turnPoints}</span>
                </div>
              </div>
              <div
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border tabular-nums font-extrabold text-base whitespace-nowrap ${
                  secondsLeft <= 10
                    ? 'bg-rose-500/20 border-rose-400 text-rose-300'
                    : 'bg-[#0D111A] border-white/15 text-amber-300'
                }`}
              >
                <Timer className="w-4 h-4" aria-hidden="true" />
                <span>{secondsLeft}ث</span>
              </div>
            </div>

            {/* Canvas */}
            <div className="rounded-2xl overflow-hidden border border-white/15 bg-[#0B0F18]">
              <canvas
                ref={canvasRef}
                width={640}
                height={420}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="w-full aspect-[16/10.5] block touch-none cursor-crosshair"
              />
            </div>

            {/* Drawing Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0D111A] border border-white/10 rounded-2xl p-2.5">
              <div className="flex items-center gap-1.5">
                {BRUSH_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`لون ${c}`}
                    onClick={() => {
                      setIsEraser(false);
                      setBrushColor(c);
                    }}
                    className={`w-7 h-7 rounded-full border-2 transition-transform ${
                      !isEraser && brushColor === c
                        ? 'border-white scale-110'
                        : 'border-white/20'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                {[3, 6, 11].map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setBrushSize(sz)}
                    className={`min-h-[34px] px-2.5 rounded-lg text-xs font-bold border ${
                      brushSize === sz
                        ? 'bg-white/15 border-white/40 text-white'
                        : 'bg-[#151B28] border-white/10 text-slate-400'
                    }`}
                  >
                    {sz === 3 ? 'رفيع' : sz === 6 ? 'وسط' : 'عريض'}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setIsEraser((v) => !v)}
                  aria-label="ممحاة"
                  className={`min-h-[34px] px-2.5 rounded-lg border flex items-center gap-1 text-xs font-bold ${
                    isEraser
                      ? 'bg-pink-500/20 border-pink-400 text-pink-200'
                      : 'bg-[#151B28] border-white/10 text-slate-300'
                  }`}
                >
                  <Eraser className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleUndo}
                  aria-label="تراجع خطوة"
                  className="min-h-[34px] px-2.5 rounded-lg bg-[#151B28] border border-white/10 text-slate-300"
                >
                  <Undo2 className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    resetCanvasSurface();
                  }}
                  aria-label="مسح اللوحة"
                  className="min-h-[34px] px-2.5 rounded-lg bg-[#151B28] border border-white/10 text-rose-300"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleCorrectWord}
                className="min-h-[54px] rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-base flex items-center justify-center gap-2"
              >
                <Check className="w-5 h-5" aria-hidden="true" />
                <span>خمنوها! (+1)</span>
              </button>
              <button
                type="button"
                onClick={handleSkipWord}
                className="min-h-[54px] rounded-2xl bg-white/5 hover:bg-white/10 border border-white/15 text-slate-200 font-bold text-base flex items-center justify-center gap-2"
              >
                <SkipForward className="w-5 h-5" aria-hidden="true" />
                <span>تبديل الكلمة</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                soundFx.playGavel();
                onRecordHistory(
                  `ارسم وخمّن: ${currentArtist.teamName ?? currentArtist.artistName} جاب ${turnPoints} نقطة`
                );
                setPhase('turn_end');
              }}
              className="w-full text-center text-xs text-slate-400 hover:text-white underline"
            >
              إنهاء الدور الآن
            </button>
          </section>
        )}

        {phase === 'turn_end' && (
          <div className="space-y-5">
            <section className="bg-[#151B28] border border-pink-400/30 rounded-3xl p-6 text-center space-y-3">
              <Palette className="w-10 h-10 text-pink-400 mx-auto" aria-hidden="true" />
              <h2 className="font-display text-2xl font-extrabold text-white">
                انتهى دور {currentArtist.artistName}!
              </h2>
              <p className="text-base text-emerald-400 font-extrabold tabular-nums">
                نقاط الدور: {turnPoints}
              </p>
              {guessedWords.length > 0 && (
                <div className="flex flex-wrap justify-center gap-2 pt-2">
                  {guessedWords.map((w, i) => (
                    <span
                      key={`${w}_${i}`}
                      className="text-xs px-3 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-emerald-200"
                    >
                      {w}
                    </span>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-[#151B28] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-3">
              <h3 className="font-display font-bold text-sm sm:text-base text-white flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-400" aria-hidden="true" />
                <span>النتائج الحالية</span>
              </h3>
              {effectiveMode === 'teams' ? (
                <div className="grid grid-cols-2 gap-3">
                  {teams.map((t) => (
                    <div
                      key={t.id}
                      className="bg-[#0D111A] border border-white/10 rounded-xl p-3 flex items-center justify-between"
                    >
                      <span className="font-bold text-sm text-white flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-pink-400" aria-hidden="true" />
                        <span>{t.name}</span>
                      </span>
                      <span className="tabular-nums font-extrabold text-lg text-amber-400">
                        {scores[t.id] ?? 0}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {players.map((p) => (
                    <div
                      key={p.id}
                      className="bg-[#0D111A] border border-white/10 rounded-xl px-3 py-2 flex items-center justify-between text-xs"
                    >
                      <span className="font-semibold text-slate-200 truncate">{p.name}</span>
                      <span className="tabular-nums font-bold text-amber-400 whitespace-nowrap">
                        {scores[p.id] ?? 0} نقطة
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleNextTurn}
                className="min-h-[52px] rounded-2xl bg-pink-500 hover:bg-pink-400 text-white font-extrabold text-base flex items-center justify-center gap-2"
              >
                <Play className="w-5 h-5" aria-hidden="true" />
                <span>الدور التالي</span>
              </button>
              <button
                type="button"
                onClick={() => setPhase('setup')}
                className="min-h-[52px] rounded-2xl bg-white/5 hover:bg-white/10 border border-white/15 text-white font-bold text-base flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>تغيير الإعدادات</span>
              </button>
            </div>

            <NonIntrusiveSponsorBar
              supporterAdFree={supporterAdFree}
              onOpenSupport={onOpenSupport}
              variant="round_end"
            />
          </div>
        )}
      </main>
    </div>
  );
}
