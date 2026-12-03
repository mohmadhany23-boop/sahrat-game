import { AlertTriangle, Check, Play, RotateCcw, SkipForward, Timer, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { GameTopBar } from '../components/GameTopBar';
import { NonIntrusiveSponsorBar } from '../components/NonIntrusiveSponsorBar';
import { PlayerRosterEditor } from '../components/PlayerRosterEditor';
import {
  TABOO_CARDS,
  TABOO_CATEGORIES,
  TabooCard,
  TabooCategoryId,
} from '../data/tabooData';
import {
  applyTabooDelta,
  CharadesTeam,
  pickUnusedItem,
  splitPlayersIntoTeams,
} from '../engine/extraGamesEngine';
import { Player } from '../engine/storage';
import { soundFx } from '../utils/sound';

type TabooPhase = 'setup' | 'ready' | 'playing' | 'turn_end';

interface TabooGameProps {
  players: Player[];
  onChangePlayers: (players: Player[]) => void;
  onRecordHistory: (summary: string) => void;
  onBackHome: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  supporterAdFree: boolean;
  onOpenSupport: () => void;
}

export function TabooGame({
  players,
  onChangePlayers,
  onRecordHistory,
  onBackHome,
  soundEnabled,
  onToggleSound,
  supporterAdFree,
  onOpenSupport,
}: TabooGameProps) {
  const [phase, setPhase] = useState<TabooPhase>('setup');
  const [categoryId, setCategoryId] = useState<TabooCategoryId>('all');
  const [roundDuration, setRoundDuration] = useState<number>(60);

  const [teams, setTeams] = useState<[CharadesTeam, CharadesTeam]>(() => splitPlayersIntoTeams(players));
  const [scores, setScores] = useState<Record<string, number>>({});
  const [turnIndex, setTurnIndex] = useState<number>(0);

  const [usedIds, setUsedIds] = useState<string[]>([]);
  const [currentCard, setCurrentCard] = useState<TabooCard | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(60);
  const [turnPoints, setTurnPoints] = useState<number>(0);
  const [tabooFaults, setTabooFaults] = useState<number>(0);

  const isValidCount = players.length >= 2 && players.length <= 15;
  const isTeamMode = players.length >= 4;

  const drawCard = (used: string[]) => {
    const pool =
      categoryId === 'all'
        ? TABOO_CARDS
        : TABOO_CARDS.filter((c) => c.categoryId === categoryId);
    const { item, nextUsedIds } = pickUnusedItem(pool, used);
    setUsedIds(nextUsedIds);
    setCurrentCard(item);
  };

  const getCurrentSpeaker = () => {
    if (isTeamMode) {
      const team = teams[turnIndex % 2];
      const speakerOffset = Math.floor(turnIndex / 2) % Math.max(1, team.players.length);
      const speaker = team.players[speakerOffset] ?? players[0];
      return { speakerName: speaker.name, teamName: team.name, scoreKey: team.id };
    }
    const speaker = players[turnIndex % players.length] ?? players[0];
    return { speakerName: speaker.name, scoreKey: speaker.id };
  };

  const startSession = () => {
    if (!isValidCount) return;
    soundFx.playWhoosh();
    setTeams(splitPlayersIntoTeams(players));
    setScores({});
    setTurnIndex(0);
    setTurnPoints(0);
    setTabooFaults(0);
    setSecondsLeft(roundDuration);
    drawCard(usedIds);
    setPhase('ready');
  };

  useEffect(() => {
    if (phase !== 'playing') return;
    if (secondsLeft <= 0) {
      soundFx.playGavel();
      const speaker = getCurrentSpeaker();
      onRecordHistory(`كلمة ممنوعة: ${speaker.teamName ?? speaker.speakerName} أنهى الجولة بـ ${turnPoints} نقطة`);
      setPhase('turn_end');
      return;
    }

    const timer = window.setTimeout(() => {
      const next = secondsLeft - 1;
      if (next <= 8 && next > 0) soundFx.playTick(1.3);
      setSecondsLeft(next);
    }, 1000);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, secondsLeft]);

  const handleAction = (action: 'correct' | 'taboo' | 'skip') => {
    const speaker = getCurrentSpeaker();
    if (action === 'correct') {
      soundFx.playVictory();
      setTurnPoints((p) => p + 1);
      setScores((prev) => ({
        ...prev,
        [speaker.scoreKey]: applyTabooDelta(prev[speaker.scoreKey] ?? 0, 'correct'),
      }));
    } else if (action === 'taboo') {
      soundFx.playSuspicion();
      setTabooFaults((f) => f + 1);
      setTurnPoints((p) => Math.max(0, p - 1));
      setScores((prev) => ({
        ...prev,
        [speaker.scoreKey]: applyTabooDelta(prev[speaker.scoreKey] ?? 0, 'taboo'),
      }));
    } else {
      soundFx.playClick();
    }
    drawCard(usedIds);
  };

  const handleNextTurn = () => {
    soundFx.playWhoosh();
    setTurnIndex((i) => i + 1);
    setTurnPoints(0);
    setTabooFaults(0);
    setSecondsLeft(roundDuration);
    drawCard(usedIds);
    setPhase('ready');
  };

  const speaker = getCurrentSpeaker();

  return (
    <div className="min-h-screen bg-[#0A0D14] text-slate-100 flex flex-col">
      <GameTopBar
        title="كلمة ممنوعة"
        subtitle={`تحدي الشرح السريع · ${TABOO_CARDS.length} كارت`}
        onBackHome={onBackHome}
        soundEnabled={soundEnabled}
        onToggleSound={onToggleSound}
      />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 sm:py-8 space-y-6">
        {phase === 'setup' && (
          <div className="space-y-6">
            <section className="bg-[#151B28] border border-white/10 rounded-3xl p-5 space-y-2">
              <h2 className="font-display text-xl font-extrabold text-rose-400">
                اشرح الكلمة بدون الـ 4 كلمات الممنوعة!
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                الشارح بيوصف الكلمة الرئيسية لفريقه، ومنافس واحد يقف جنبه يراقب الكلمات الممنوعة. لو نطق أي كلمة من القائمة الممنوعة يضغط المراقب على زر الإنذار!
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
              <div className="space-y-2">
                <span className="block text-xs font-bold text-slate-400">وقت الجولة:</span>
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
                          ? 'bg-rose-500 text-white border-rose-400'
                          : 'bg-[#0D111A] border-white/10 text-slate-300'
                      }`}
                    >
                      {sec} ثانية
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-bold text-slate-400">تصنيف الكروت:</span>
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
                    كل التصنيفات ({TABOO_CARDS.length})
                  </button>
                  {TABOO_CATEGORIES.map((cat) => (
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
            </section>

            <button
              type="button"
              disabled={!isValidCount}
              onClick={startSession}
              className="w-full min-h-[54px] rounded-2xl bg-rose-500 hover:bg-rose-400 disabled:bg-slate-700 disabled:text-slate-400 text-white font-extrabold text-base sm:text-lg flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
            >
              <Play className="w-5 h-5" aria-hidden="true" />
              <span>ابدأ جولة كلمة ممنوعة</span>
            </button>
          </div>
        )}

        {phase === 'ready' && (
          <section className="bg-[#151B28] border border-rose-400/25 rounded-3xl p-6 sm:p-8 text-center space-y-5">
            <p className="text-xs font-bold text-rose-400">
              {isTeamMode ? `جولة ${speaker.teamName}` : 'الدور الفردي'}
            </p>
            <h2 className="font-display text-3xl font-extrabold text-white">
              الشارح: <span className="text-amber-400">{speaker.speakerName}</span>
            </h2>
            <p className="text-sm text-slate-300 max-w-md mx-auto leading-relaxed">
              خلي الموبايل مع الشارح ومراقب واحد من الفريق التاني بس يشوف الشاشة، وبمجرد ما تضغط ابدأ التايمر هيبدأ العد التنازلي!
            </p>
            <button
              type="button"
              onClick={() => {
                soundFx.playWhoosh();
                setPhase('playing');
              }}
              className="w-full min-h-[54px] rounded-2xl bg-rose-500 hover:bg-rose-400 text-white font-extrabold text-lg flex items-center justify-center gap-2"
            >
              <Play className="w-5 h-5" aria-hidden="true" />
              <span>اعرض الكارت وابدأ ({roundDuration} ثانية)</span>
            </button>
          </section>
        )}

        {phase === 'playing' && currentCard && (
          <section className="bg-[#151B28] border border-rose-400/30 rounded-3xl p-5 sm:p-7 space-y-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
              <div>
                <div className="text-xs text-slate-400">
                  {speaker.teamName ?? 'اللاعب'}: <strong className="text-white">{speaker.speakerName}</strong>
                </div>
                <div className="text-xs text-emerald-400 font-bold tabular-nums">
                  نقاط الجولة: {turnPoints} · أخطاء: {tabooFaults}
                </div>
              </div>
              <div
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl border tabular-nums font-extrabold text-lg whitespace-nowrap ${
                  secondsLeft <= 10
                    ? 'bg-rose-500/20 border-rose-400 text-rose-300'
                    : 'bg-[#0D111A] border-white/15 text-amber-300'
                }`}
              >
                <Timer className="w-5 h-5" aria-hidden="true" />
                <span>{secondsLeft}ث</span>
              </div>
            </div>

            {/* Target + Forbidden Card */}
            <div className="bg-[#0D111A] border border-amber-400/30 rounded-2xl p-5 text-center space-y-4">
              <div className="pb-3 border-b border-white/10">
                <span className="block text-[11px] text-amber-400 font-bold mb-1">الكلمة المطلوب شرحها:</span>
                <div className="font-display text-3xl sm:text-4xl font-extrabold text-white">
                  {currentCard.word}
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-bold text-rose-400">ممنوع تمامًا تنطق هذه الكلمات:</span>
                <div className="grid grid-cols-2 gap-2">
                  {currentCard.forbidden.map((fw) => (
                    <div
                      key={fw}
                      className="py-2.5 px-3 rounded-xl bg-rose-500/10 border border-rose-400/25 text-rose-200 font-bold text-sm"
                    >
                      {fw}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleAction('correct')}
                className="min-h-[54px] rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-base flex items-center justify-center gap-2"
              >
                <Check className="w-5 h-5" aria-hidden="true" />
                <span>صح! (+1)</span>
              </button>
              <button
                type="button"
                onClick={() => handleAction('taboo')}
                className="min-h-[54px] rounded-2xl bg-rose-500 hover:bg-rose-400 text-white font-extrabold text-base flex items-center justify-center gap-2"
              >
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                <span>ممنوعة! (-1)</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => handleAction('skip')}
                className="min-h-[44px] px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-slate-200 font-bold text-sm flex items-center gap-2"
              >
                <SkipForward className="w-4 h-4" aria-hidden="true" />
                <span>تخطي الكارت</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFx.playGavel();
                  const currentSpeaker = getCurrentSpeaker();
                  onRecordHistory(`كلمة ممنوعة: ${currentSpeaker.teamName ?? currentSpeaker.speakerName} أنهى الجولة بـ ${turnPoints} نقطة`);
                  setPhase('turn_end');
                }}
                className="text-xs text-slate-400 hover:text-white underline"
              >
                إنهاء الجولة
              </button>
            </div>
          </section>
        )}

        {phase === 'turn_end' && (
          <div className="space-y-5">
            <section className="bg-[#151B28] border border-rose-400/30 rounded-3xl p-6 text-center space-y-3">
              <h2 className="font-display text-2xl font-extrabold text-white">
                انتهت جولة {speaker.speakerName}!
              </h2>
              <p className="text-base text-amber-400 font-extrabold tabular-nums">
                صافي النقاط: {turnPoints} · أخطاء الكلمات الممنوعة: {tabooFaults}
              </p>
            </section>

            <section className="bg-[#151B28] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-3">
              <h3 className="font-display font-bold text-sm sm:text-base text-white flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-400" aria-hidden="true" />
                <span>لوحة النتائج</span>
              </h3>
              {isTeamMode ? (
                <div className="grid grid-cols-2 gap-3">
                  {teams.map((t) => (
                    <div
                      key={t.id}
                      className="bg-[#0D111A] border border-white/10 rounded-xl p-3 flex items-center justify-between"
                    >
                      <span className="font-bold text-sm text-white">{t.name}</span>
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
                      <span className="tabular-nums font-bold text-amber-400 whitespace-nowrap shrink-0">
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
                className="min-h-[52px] rounded-2xl bg-rose-500 hover:bg-rose-400 text-white font-extrabold text-base flex items-center justify-center gap-2"
              >
                <Play className="w-5 h-5" aria-hidden="true" />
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
