import { CheckCircle2, Dices, Flame, MessageCircleQuestion, Play, RefreshCw, RotateCcw, Trophy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { GameTopBar } from '../components/GameTopBar';
import { NonIntrusiveSponsorBar } from '../components/NonIntrusiveSponsorBar';
import { PlayerRosterEditor } from '../components/PlayerRosterEditor';
import {
  TRUTH_DARE_CARDS,
  TruthDareCard,
  TruthDareKind,
  TruthDareMood,
} from '../data/truthDareData';
import { pickUnusedItem } from '../engine/extraGamesEngine';
import { Player } from '../engine/storage';
import { soundFx } from '../utils/sound';

type TruthDarePhase = 'setup' | 'spin' | 'choose_type' | 'card' | 'summary';
type MoodFilter = 'الكل' | TruthDareMood;

interface TruthDareGameProps {
  players: Player[];
  onChangePlayers: (players: Player[]) => void;
  onRecordHistory: (summary: string) => void;
  onBackHome: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  supporterAdFree: boolean;
  onOpenSupport: () => void;
}

export function TruthDareGame({
  players,
  onChangePlayers,
  onRecordHistory,
  onBackHome,
  soundEnabled,
  onToggleSound,
  supporterAdFree,
  onOpenSupport,
}: TruthDareGameProps) {
  const [phase, setPhase] = useState<TruthDarePhase>('setup');
  const [mood, setMood] = useState<MoodFilter>('الكل');
  const [activePlayerIndex, setActivePlayerIndex] = useState<number>(0);
  const [spinning, setSpinning] = useState<boolean>(false);
  const [usedIds, setUsedIds] = useState<string[]>([]);
  const [currentCard, setCurrentCard] = useState<TruthDareCard | null>(null);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [roundsCompleted, setRoundsCompleted] = useState<number>(0);
  const spinIntervalRef = useRef<number | null>(null);

  const clearSpinInterval = () => {
    if (spinIntervalRef.current !== null) {
      window.clearInterval(spinIntervalRef.current);
      spinIntervalRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearSpinInterval();
  }, []);

  const isValidCount = players.length >= 2 && players.length <= 15;
  const activePlayer = players[activePlayerIndex] ?? players[0];

  const handleSpinBottle = () => {
    if (spinning || players.length < 2) return;
    clearSpinInterval();
    setSpinning(true);
    soundFx.playWhoosh();

    let ticks = 0;
    const totalTicks = 8;
    spinIntervalRef.current = window.setInterval(() => {
      ticks += 1;
      soundFx.playTick(1 + ticks * 0.08);
      setActivePlayerIndex(Math.floor(Math.random() * players.length));
      if (ticks >= totalTicks) {
        clearSpinInterval();
        const finalIndex = Math.floor(Math.random() * players.length);
        setActivePlayerIndex(finalIndex);
        setSpinning(false);
        soundFx.playReveal();
        setPhase('choose_type');
      }
    }, 110);
  };

  const handleSelectKind = (kind: TruthDareKind) => {
    soundFx.playClick();
    const pool = TRUTH_DARE_CARDS.filter(
      (card) => card.kind === kind && (mood === 'الكل' || card.mood === mood)
    );
    const { item, nextUsedIds } = pickUnusedItem(pool, usedIds);
    setUsedIds(nextUsedIds);
    setCurrentCard(item);
    setPhase('card');
  };

  const handleCompleteCard = (completed: boolean) => {
    if (!activePlayer || !currentCard) return;
    if (completed) {
      soundFx.playVictory();
      setScores((prev) => ({
        ...prev,
        [activePlayer.id]: (prev[activePlayer.id] ?? 0) + 1,
      }));
      onRecordHistory(
        `صراحة ولا تحدي: ${activePlayer.name} نفّذ ${
          currentCard.kind === 'truth' ? 'صراحة' : 'تحدي'
        }`
      );
    } else {
      soundFx.playClick();
    }
    setRoundsCompleted((r) => r + 1);
    setPhase('summary');
  };

  return (
    <div className="min-h-screen bg-[#0A0D14] text-slate-100 flex flex-col">
      <GameTopBar
        title="صراحة ولا تحدي"
        subtitle={`2–15 لاعب · ${TRUTH_DARE_CARDS.length} بطاقة آمنة ومضحكة`}
        onBackHome={onBackHome}
        soundEnabled={soundEnabled}
        onToggleSound={onToggleSound}
      />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 sm:py-8 space-y-6">
        {phase === 'setup' && (
          <div className="space-y-6">
            <section className="bg-[#151B28] border border-white/10 rounded-3xl p-5 space-y-2">
              <h2 className="font-display text-xl font-extrabold text-emerald-400">
                لف الإزازة واختار بجرأة!
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                أسئلة صراحة طريفة وتحديات حركية وتمثيلية آمنة ومحترمة تناسب العيلة أو الصحاب. لفوا العجلة العشوائية أو خدوا أدواركم بالدور!
              </p>
            </section>

            <PlayerRosterEditor
              players={players}
              onChangePlayers={onChangePlayers}
              minPlayers={2}
              maxPlayers={15}
              title="اللاعبون المشاركون"
            />

            <section className="bg-[#151B28] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-3">
              <span className="block text-xs font-bold text-slate-400">أجواء الأسئلة والتحديات:</span>
              <div className="grid grid-cols-3 gap-2">
                {(['الكل', 'عائلي ولطيف', 'شبابي ومضحك'] as MoodFilter[]).map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      setMood(item);
                    }}
                    className={`min-h-[44px] px-2 rounded-xl text-xs sm:text-sm font-bold border transition-colors ${
                      mood === item
                        ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                        : 'bg-[#0D111A] border-white/10 text-slate-300'
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </section>

            <button
              type="button"
              disabled={!isValidCount}
              onClick={() => {
                soundFx.playWhoosh();
                setPhase('spin');
              }}
              className="w-full min-h-[54px] rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-extrabold text-base sm:text-lg flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
            >
              <Play className="w-5 h-5" aria-hidden="true" />
              <span>ابدأ القعدة</span>
            </button>
          </div>
        )}

        {phase === 'spin' && (
          <section className="bg-[#151B28] border border-emerald-400/25 rounded-3xl p-6 sm:p-8 text-center space-y-6">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center mx-auto">
              <Dices className={`w-9 h-9 ${spinning ? 'animate-spin' : ''}`} aria-hidden="true" />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-400">الدور وقع على:</p>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-amber-400 min-h-[44px]">
                {activePlayer?.name}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={spinning}
                onClick={handleSpinBottle}
                className="min-h-[54px] px-5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-extrabold text-base flex items-center justify-center gap-2"
              >
                <RefreshCw className={`w-5 h-5 ${spinning ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{spinning ? 'الإزازة بتلف...' : 'لف الاختيار العشوائي'}</span>
              </button>
              <button
                type="button"
                disabled={spinning}
                onClick={() => {
                  soundFx.playClick();
                  setPhase('choose_type');
                }}
                className="min-h-[54px] px-5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/15 text-white font-bold text-base"
              >
                اختار للاعب ده مباشرة
              </button>
            </div>
          </section>
        )}

        {phase === 'choose_type' && activePlayer && (
          <section className="bg-[#151B28] border border-white/10 rounded-3xl p-6 sm:p-8 text-center space-y-6">
            <div className="space-y-2">
              <p className="text-xs font-bold text-emerald-400">دور اللاعب</p>
              <h2 className="font-display text-3xl font-extrabold text-white">
                يا {activePlayer.name}، هتختار إيه؟
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => handleSelectKind('truth')}
                className="min-h-[110px] p-5 rounded-2xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-sky-200 flex flex-col items-center justify-center gap-2 transition-colors"
              >
                <MessageCircleQuestion className="w-8 h-8 text-sky-400" aria-hidden="true" />
                <span className="font-display text-2xl font-extrabold text-white">صراحة</span>
                <span className="text-xs text-sky-300">سؤال وإجابة بصدق</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectKind('dare')}
                className="min-h-[110px] p-5 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 flex flex-col items-center justify-center gap-2 transition-colors"
              >
                <Flame className="w-8 h-8 text-amber-400" aria-hidden="true" />
                <span className="font-display text-2xl font-extrabold text-white">تحدي</span>
                <span className="text-xs text-amber-300">نفّذ المطلوب فورًا</span>
              </button>
            </div>
          </section>
        )}

        {phase === 'card' && activePlayer && currentCard && (
          <section className="bg-[#151B28] border border-amber-400/30 rounded-3xl p-6 sm:p-8 text-center space-y-6">
            <div className="flex items-center justify-center gap-2 text-xs font-bold text-amber-300">
              <span>{currentCard.kind === 'truth' ? 'بطاقة صراحة' : 'بطاقة تحدي'}</span>
              <span aria-hidden="true">·</span>
              <span>{currentCard.mood}</span>
              <span aria-hidden="true">·</span>
              <span>لـ {activePlayer.name}</span>
            </div>

            <div className="bg-[#0D111A] border border-white/10 rounded-2xl p-6">
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white leading-relaxed text-balance">
                {currentCard.text}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => handleCompleteCard(true)}
                className="sm:col-span-2 min-h-[54px] rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-base flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                <span>نفّذت بنجاح! (+1 نقطة)</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectKind(currentCard.kind)}
                className="min-h-[54px] rounded-2xl bg-white/5 hover:bg-white/10 border border-white/15 text-slate-200 font-bold text-sm"
              >
                تبديل الكارت
              </button>
            </div>
            <button
              type="button"
              onClick={() => handleCompleteCard(false)}
              className="text-xs text-slate-400 hover:text-white underline"
            >
              تخطي بدون نقاط
            </button>
          </section>
        )}

        {phase === 'summary' && (
          <div className="space-y-5">
            <section className="bg-[#151B28] border border-white/10 rounded-2xl p-5 space-y-3">
              <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-400" aria-hidden="true" />
                <span>نقاط الشجاعة والصراحة ({roundsCompleted} جولات)</span>
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {players.map((p) => (
                  <div
                    key={p.id}
                    className="bg-[#0D111A] border border-white/10 rounded-xl px-3 py-2.5 flex items-center justify-between text-xs"
                  >
                    <span className="font-semibold text-slate-200 truncate">{p.name}</span>
                    <span className="tabular-nums font-bold text-emerald-400 whitespace-nowrap shrink-0">
                      {scores[p.id] ?? 0} نقطة
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setActivePlayerIndex((prev) => (prev + 1) % players.length);
                  soundFx.playWhoosh();
                  setPhase('spin');
                }}
                className="min-h-[52px] rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-base flex items-center justify-center gap-2"
              >
                <Dices className="w-5 h-5" aria-hidden="true" />
                <span>الجولة التالية</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  setPhase('setup');
                }}
                className="min-h-[52px] rounded-2xl bg-white/5 hover:bg-white/10 border border-white/15 text-white font-bold text-base flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>تغيير الأجواء أو اللاعبين</span>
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
