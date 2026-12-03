import { Check, Clapperboard, Play, RotateCcw, SkipForward, Timer, Trophy, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { GameTopBar } from '../components/GameTopBar';
import { NonIntrusiveSponsorBar } from '../components/NonIntrusiveSponsorBar';
import { PassPhonePrivacyGate } from '../components/PassPhonePrivacyGate';
import { PlayerRosterEditor } from '../components/PlayerRosterEditor';
import {
  CHARADES_CATEGORIES,
  CHARADES_ITEMS,
  CharadesCategoryId,
  CharadesItem,
} from '../data/charadesData';
import { CharadesTeam, pickUnusedItem, splitPlayersIntoTeams } from '../engine/extraGamesEngine';
import { Player } from '../engine/storage';
import { soundFx } from '../utils/sound';

type CharadesPhase = 'setup' | 'actor_peek' | 'acting' | 'turn_end';
type PlayMode = 'teams' | 'individual';

interface CharadesGameProps {
  players: Player[];
  onChangePlayers: (players: Player[]) => void;
  onRecordHistory: (summary: string) => void;
  onBackHome: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  supporterAdFree: boolean;
  onOpenSupport: () => void;
}

export function CharadesGame({
  players,
  onChangePlayers,
  onRecordHistory,
  onBackHome,
  soundEnabled,
  onToggleSound,
  supporterAdFree,
  onOpenSupport,
}: CharadesGameProps) {
  const [phase, setPhase] = useState<CharadesPhase>('setup');
  const [playMode, setPlayMode] = useState<PlayMode>(players.length >= 4 ? 'teams' : 'individual');
  const [categoryId, setCategoryId] = useState<CharadesCategoryId>('all');
  const [roundDuration, setRoundDuration] = useState<number>(60);

  const [teams, setTeams] = useState<[CharadesTeam, CharadesTeam]>(() => splitPlayersIntoTeams(players));
  const [scores, setScores] = useState<Record<string, number>>({});
  const [turnIndex, setTurnIndex] = useState<number>(0);

  const [usedIds, setUsedIds] = useState<string[]>([]);
  const [currentItem, setCurrentItem] = useState<CharadesItem | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(60);
  const [turnPoints, setTurnPoints] = useState<number>(0);
  const [guessedWords, setGuessedWords] = useState<string[]>([]);

  const isValidCount = players.length >= 2 && players.length <= 15;
  const canUseTeams = players.length >= 4;
  const effectiveMode: PlayMode = canUseTeams ? playMode : 'individual';

  const drawItem = (currentUsed: string[]) => {
    const pool =
      categoryId === 'all'
        ? CHARADES_ITEMS
        : CHARADES_ITEMS.filter((item) => item.categoryId === categoryId);
    const { item, nextUsedIds } = pickUnusedItem(pool, currentUsed);
    setUsedIds(nextUsedIds);
    setCurrentItem(item);
    return nextUsedIds;
  };

  const getCurrentActor = (): { actorName: string; teamName?: string; scoreKey: string } => {
    if (effectiveMode === 'teams') {
      const team = teams[turnIndex % 2];
      const actorOffset = Math.floor(turnIndex / 2) % Math.max(1, team.players.length);
      const actor = team.players[actorOffset] ?? players[0];
      return { actorName: actor.name, teamName: team.name, scoreKey: team.id };
    }
    const actor = players[turnIndex % players.length] ?? players[0];
    return { actorName: actor.name, scoreKey: actor.id };
  };

  const startSession = () => {
    if (!isValidCount) return;
    soundFx.playWhoosh();
    const builtTeams = splitPlayersIntoTeams(players);
    setTeams(builtTeams);
    setScores({});
    setTurnIndex(0);
    setTurnPoints(0);
    setGuessedWords([]);
    drawItem(usedIds);
    setSecondsLeft(roundDuration);
    setPhase('actor_peek');
  };

  useEffect(() => {
    if (phase !== 'acting') return;
    if (secondsLeft <= 0) {
      soundFx.playGavel();
      const actor = getCurrentActor();
      onRecordHistory(`بدون كلام: ${actor.teamName ?? actor.actorName} جاب ${turnPoints} نقطة`);
      setPhase('turn_end');
      return;
    }

    const timer = window.setTimeout(() => {
      const next = secondsLeft - 1;
      if (next <= 10 && next > 0) {
        soundFx.playTick(next <= 4 ? 1.5 : 1);
      }
      setSecondsLeft(next);
    }, 1000);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, secondsLeft]);

  const handleCorrect = () => {
    if (!currentItem) return;
    soundFx.playVictory();
    const actor = getCurrentActor();
    setScores((prev) => ({
      ...prev,
      [actor.scoreKey]: (prev[actor.scoreKey] ?? 0) + 1,
    }));
    setTurnPoints((p) => p + 1);
    setGuessedWords((prev) => [...prev, currentItem.phrase]);
    drawItem(usedIds);
  };

  const handleSkip = () => {
    soundFx.playClick();
    drawItem(usedIds);
  };

  const handleNextTurn = () => {
    soundFx.playWhoosh();
    setTurnIndex((i) => i + 1);
    setTurnPoints(0);
    setGuessedWords([]);
    setSecondsLeft(roundDuration);
    drawItem(usedIds);
    setPhase('actor_peek');
  };

  const currentActor = getCurrentActor();

  return (
    <div className="min-h-screen bg-[#0A0D14] text-slate-100 flex flex-col">
      <GameTopBar
        title="بدون كلام"
        subtitle={`تمثيل صامت · ${CHARADES_ITEMS.length} فيلم وأغنية ومثل`}
        onBackHome={onBackHome}
        soundEnabled={soundEnabled}
        onToggleSound={onToggleSound}
      />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 sm:py-8 space-y-6">
        {phase === 'setup' && (
          <div className="space-y-6">
            <section className="bg-[#151B28] border border-white/10 rounded-3xl p-5 space-y-2">
              <h2 className="font-display text-xl font-extrabold text-violet-400">
                مثّل من غير ولا كلمة!
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                الممثل يشوف الجملة سرًا وبعدين يشغّل المؤقت ويمثل بالإشارة فقط من غير أي كلام أو همس، والفريق يحاول يخمن أسرع ما يمكن!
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
                <span className="block text-xs font-bold text-slate-400">نظام اللعب:</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!canUseTeams}
                    onClick={() => {
                      soundFx.playClick();
                      setPlayMode('teams');
                    }}
                    className={`min-h-[44px] px-3 rounded-xl text-xs sm:text-sm font-bold border transition-colors ${
                      effectiveMode === 'teams'
                        ? 'bg-violet-500/20 border-violet-400 text-violet-200'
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
                    className={`min-h-[44px] px-3 rounded-xl text-xs sm:text-sm font-bold border transition-colors ${
                      effectiveMode === 'individual'
                        ? 'bg-violet-500/20 border-violet-400 text-violet-200'
                        : 'bg-[#0D111A] border-white/10 text-slate-300'
                    }`}
                  >
                    أدوار فردية
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-bold text-slate-400">مدة الجولة:</span>
                <div className="grid grid-cols-3 gap-2">
                  {[45, 60, 90].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        setRoundDuration(sec);
                      }}
                      className={`min-h-[42px] rounded-xl text-xs sm:text-sm font-bold border tabular-nums transition-colors ${
                        roundDuration === sec
                          ? 'bg-violet-500 text-slate-950 border-violet-400'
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
                    className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold border whitespace-nowrap ${
                      categoryId === 'all'
                        ? 'bg-violet-500 text-slate-950 border-violet-400'
                        : 'bg-[#0D111A] border-white/10 text-slate-300'
                    }`}
                  >
                    كوكتيل كل التصنيفات
                  </button>
                  {CHARADES_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        setCategoryId(cat.id);
                      }}
                      className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold border whitespace-nowrap ${
                        categoryId === cat.id
                          ? 'bg-violet-500 text-slate-950 border-violet-400'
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
              className="w-full min-h-[54px] rounded-2xl bg-violet-500 hover:bg-violet-400 disabled:bg-slate-700 disabled:text-slate-400 text-white font-extrabold text-base sm:text-lg flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
            >
              <Play className="w-5 h-5" aria-hidden="true" />
              <span>ابدأ التحدي الصامت</span>
            </button>
          </div>
        )}

        {phase === 'actor_peek' && currentItem && (
          <PassPhonePrivacyGate
            key={`charades_turn_${turnIndex}`}
            playerName={
              currentActor.teamName
                ? `${currentActor.actorName} (${currentActor.teamName})`
                : currentActor.actorName
            }
            playerIndex={turnIndex % players.length}
            totalPlayers={players.length}
            accentColorClass="bg-violet-500 hover:bg-violet-400 text-white"
            revealButtonLabel="أنا الممثل · اعرض لي الكلمة سرًا"
            hideButtonLabel="شفته وحفظته · ابدأ التايمر الآن!"
            onCompletePlayer={() => {
              soundFx.playWhoosh();
              setPhase('acting');
            }}
          >
            <div className="bg-[#0D111A] border border-violet-400/40 rounded-2xl p-6 text-center space-y-2">
              <div className="text-xs font-bold text-violet-300">
                المطلوب تمثيله بدون صوت:
              </div>
              <div className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                {currentItem.phrase}
              </div>
              <p className="text-xs text-slate-400 pt-1">
                تقدر تبدل الكلمة قبل ما تبدأ أو تخفيها وتبدأ التايمر!
              </p>
            </div>
          </PassPhonePrivacyGate>
        )}

        {phase === 'acting' && currentItem && (
          <section className="bg-[#151B28] border border-violet-400/30 rounded-3xl p-6 sm:p-8 text-center space-y-6">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-white/10">
              <div className="text-right">
                <div className="text-xs text-slate-400">الدور الحالي</div>
                <div className="font-bold text-sm sm:text-base text-white">
                  {currentActor.teamName
                    ? `${currentActor.actorName} · ${currentActor.teamName}`
                    : currentActor.actorName}
                </div>
              </div>
              <div
                className={`flex items-center gap-2 px-4 py-2 rounded-xl border tabular-nums font-extrabold text-xl whitespace-nowrap ${
                  secondsLeft <= 10
                    ? 'bg-rose-500/20 border-rose-400 text-rose-300'
                    : 'bg-violet-500/15 border-violet-400/40 text-violet-200'
                }`}
              >
                <Timer className="w-5 h-5" aria-hidden="true" />
                <span>{secondsLeft}ث</span>
              </div>
            </div>

            <div className="bg-[#0D111A] border border-white/10 rounded-2xl p-6 space-y-2">
              <div className="text-xs text-slate-400">الكلمة الحالية (للممثل فقط!)</div>
              <div className="font-display text-2xl sm:text-3xl font-extrabold text-amber-300">
                {currentItem.phrase}
              </div>
              <div className="text-xs text-emerald-400 font-bold tabular-nums pt-1">
                نقاط الدور ده: {turnPoints}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleCorrect}
                className="min-h-[56px] rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-base flex items-center justify-center gap-2"
              >
                <Check className="w-5 h-5" aria-hidden="true" />
                <span>جابوها! (+1)</span>
              </button>
              <button
                type="button"
                onClick={handleSkip}
                className="min-h-[56px] rounded-2xl bg-white/5 hover:bg-white/10 border border-white/15 text-slate-200 font-bold text-base flex items-center justify-center gap-2"
              >
                <SkipForward className="w-5 h-5" aria-hidden="true" />
                <span>تخطي</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                soundFx.playGavel();
                const actor = getCurrentActor();
                onRecordHistory(`بدون كلام: ${actor.teamName ?? actor.actorName} جاب ${turnPoints} نقطة`);
                setPhase('turn_end');
              }}
              className="text-xs text-slate-400 hover:text-white underline"
            >
              إنهاء الدور الآن
            </button>
          </section>
        )}

        {phase === 'turn_end' && (
          <div className="space-y-5">
            <section className="bg-[#151B28] border border-violet-400/30 rounded-3xl p-6 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-violet-500/15 text-violet-300 flex items-center justify-center mx-auto">
                <Clapperboard className="w-8 h-8" aria-hidden="true" />
              </div>
              <h2 className="font-display text-2xl font-extrabold text-white">
                انتهى دور {currentActor.actorName}!
              </h2>
              <p className="text-base text-emerald-400 font-extrabold tabular-nums">
                مجموع الدور: {turnPoints} {turnPoints === 1 ? 'نقطة' : 'نقاط'}
              </p>

              {guessedWords.length > 0 && (
                <div className="flex flex-wrap justify-center gap-2 pt-2">
                  {guessedWords.map((w, i) => (
                    <span
                      key={`${w}_${i}`}
                      className="text-xs px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-emerald-200"
                    >
                      {w}
                    </span>
                  ))}
                </div>
              )}
            </section>

            {/* Standings */}
            <section className="bg-[#151B28] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-3">
              <h3 className="font-display font-bold text-sm sm:text-base text-white flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-400" aria-hidden="true" />
                <span>النقاط الحالية</span>
              </h3>
              {effectiveMode === 'teams' ? (
                <div className="grid grid-cols-2 gap-3">
                  {teams.map((team) => (
                    <div
                      key={team.id}
                      className="bg-[#0D111A] border border-white/10 rounded-xl p-3 space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm text-white flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-violet-400" aria-hidden="true" />
                          <span>{team.name}</span>
                        </span>
                        <span className="tabular-nums font-extrabold text-lg text-amber-400">
                          {scores[team.id] ?? 0}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 truncate">
                        {team.players.map((p) => p.name).join(' · ')}
                      </p>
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
                className="min-h-[52px] rounded-2xl bg-violet-500 hover:bg-violet-400 text-white font-extrabold text-base flex items-center justify-center gap-2"
              >
                <Play className="w-5 h-5" aria-hidden="true" />
                <span>الدور التالي</span>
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
