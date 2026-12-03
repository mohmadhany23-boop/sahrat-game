import {
  Check,
  Crown,
  Flame,
  Gavel,
  Minus,
  Play,
  Plus,
  RotateCcw,
  Shield,
  Snowflake,
  Sparkles,
  VenetianMask,
} from 'lucide-react';
import { useState } from 'react';
import { GameTopBar } from '../components/GameTopBar';
import { PassPhonePrivacyGate } from '../components/PassPhonePrivacyGate';
import { PlayerRosterEditor } from '../components/PlayerRosterEditor';
import { ChallengeIntensity, KingChallenge } from '../data/kingChallenges';
import {
  AccusationOutcome,
  assignKingRoles,
  createMixedHandStrikeDecree,
  evaluateOfficerAccusation,
  KingAssignment,
  KingDecreeMode,
  KingRole,
  MixedHandStrikeDecree,
  selectChallengesForDecree,
} from '../engine/kingEngine';
import { Player } from '../engine/storage';
import { soundFx } from '../utils/sound';

type KingPhase =
  | 'setup'
  | 'reveal'
  | 'officer_accuse'
  | 'accusation_result'
  | 'king_decree'
  | 'execution'
  | 'summary';

interface KingThiefGameProps {
  players: Player[];
  onChangePlayers: (players: Player[]) => void;
  onRecordHistory: (summary: string) => void;
  onBackHome: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
}

const ROLE_META: Record<KingRole, { title: string; hint: string; colorClass: string }> = {
  الحرامي: {
    title: 'أنت الحرامي!',
    hint: 'خبّي هويتك وحاول تقنع الظابط إنك بريء ومظلوم، ومتفضحش نفسك بأي تلميح.',
    colorClass: 'text-rose-400 border-rose-400/30 bg-rose-500/10',
  },
  الظابط: {
    title: 'أنت الظابط!',
    hint: 'أول ما الكل يشوف دوره، هتكشف هويتك للجميع وتختار مين في التلاتة الباقيين هو الحرامي!',
    colorClass: 'text-sky-400 border-sky-400/30 bg-sky-500/10',
  },
  الملك: {
    title: 'أنت الملك!',
    hint: 'أنت صاحب القرار الأعلى. بعد تحقيق الظابط تقدر تحكم بضرب سخنين وباردين مع بعض (بحد أقصى 10)، أو تحديات، أو عفو!',
    colorClass: 'text-amber-400 border-amber-400/30 bg-amber-500/10',
  },
  الجلاد: {
    title: 'أنت الجلاد!',
    hint: 'مهمتك تنفذ حكم الملك: الضرب السخن جامد على ظهر اليد، والضرب البارد أخف وألطف!',
    colorClass: 'text-purple-300 border-purple-400/30 bg-purple-500/10',
  },
};

export function KingThiefGame({
  players,
  onChangePlayers,
  onRecordHistory,
  onBackHome,
  soundEnabled,
  onToggleSound,
}: KingThiefGameProps) {
  const [phase, setPhase] = useState<KingPhase>('setup');
  const [assignments, setAssignments] = useState<KingAssignment[]>([]);
  const [revealIndex, setRevealIndex] = useState(0);
  const [outcome, setOutcome] = useState<AccusationOutcome | null>(null);

  const [decreeMode, setDecreeMode] = useState<KingDecreeMode>('hand_strikes');
  const [hotCount, setHotCount] = useState<number>(5);
  const [coldCount, setColdCount] = useState<number>(5);

  const [decreeIntensity, setDecreeIntensity] = useState<ChallengeIntensity>('خفيف');
  const [challengeCount, setChallengeCount] = useState<number>(3);
  const [isPardoned, setIsPardoned] = useState<boolean>(false);

  const [mixedStrikeDecree, setMixedStrikeDecree] = useState<MixedHandStrikeDecree | null>(null);
  const [hotDelivered, setHotDelivered] = useState<number>(0);
  const [coldDelivered, setColdDelivered] = useState<number>(0);

  const [selectedChallenges, setSelectedChallenges] = useState<KingChallenge[]>([]);
  const [completedChallengeIds, setCompletedChallengeIds] = useState<string[]>([]);
  const [punishmentCounts, setPunishmentCounts] = useState<Record<string, number>>({});

  const isExactFour = players.length === 4;
  const totalStrikesSelected = hotCount + coldCount;

  const startRound = () => {
    if (!isExactFour) return;
    soundFx.playWhoosh();
    const assigned = assignKingRoles(players);
    setAssignments(assigned);
    setRevealIndex(0);
    setOutcome(null);
    setIsPardoned(false);
    setMixedStrikeDecree(null);
    setHotDelivered(0);
    setColdDelivered(0);
    setSelectedChallenges([]);
    setCompletedChallengeIds([]);
    setPhase('reveal');
  };

  const handleRevealNext = () => {
    if (revealIndex + 1 < assignments.length) {
      setRevealIndex(revealIndex + 1);
    } else {
      soundFx.playMysteryClue();
      setPhase('officer_accuse');
    }
  };

  const officer = assignments.find((a) => a.role === 'الظابط');
  const king = assignments.find((a) => a.role === 'الملك');
  const executioner = assignments.find((a) => a.role === 'الجلاد');

  const handleOfficerPick = (targetPlayerId: string) => {
    const res = evaluateOfficerAccusation(assignments, targetPlayerId);
    if (res.isOfficerCorrect) {
      soundFx.playGavel();
    } else {
      soundFx.playDefeat();
    }
    setOutcome(res);
    setPhase('accusation_result');
  };

  const handleAdjustHot = (delta: number) => {
    soundFx.playClick();
    setHotCount((prev) => {
      const next = Math.max(0, Math.min(10, prev + delta));
      if (next + coldCount > 10) {
        return Math.max(0, 10 - coldCount);
      }
      if (next === 0 && coldCount === 0) return prev;
      return next;
    });
  };

  const handleAdjustCold = (delta: number) => {
    soundFx.playClick();
    setColdCount((prev) => {
      const next = Math.max(0, Math.min(10, prev + delta));
      if (hotCount + next > 10) {
        return Math.max(0, 10 - hotCount);
      }
      if (next === 0 && hotCount === 0) return prev;
      return next;
    });
  };

  const applyPreset = (hot: number, cold: number) => {
    soundFx.playClick();
    setHotCount(hot);
    setColdCount(cold);
  };

  const handleIssuePardon = () => {
    soundFx.playVictory();
    setIsPardoned(true);
    setMixedStrikeDecree(null);
    setHotDelivered(0);
    setColdDelivered(0);
    setSelectedChallenges([]);
    if (outcome) {
      onRecordHistory(
        `الحرامي والملك: الملك (${outcome.king.playerName}) أصدر عفوًا ملكيًا كاملًا عن ${outcome.punishedPlayer.playerName}!`
      );
    }
    setPhase('execution');
  };

  const handleIssueDecree = () => {
    soundFx.playGavel();
    setIsPardoned(false);
    if (outcome) {
      setPunishmentCounts((prev) => ({
        ...prev,
        [outcome.punishedPlayer.playerId]: (prev[outcome.punishedPlayer.playerId] ?? 0) + 1,
      }));
    }

    if (decreeMode === 'hand_strikes') {
      const strikeOrder = createMixedHandStrikeDecree(hotCount, coldCount);
      setMixedStrikeDecree(strikeOrder);
      setHotDelivered(0);
      setColdDelivered(0);
      setSelectedChallenges([]);
      if (outcome) {
        onRecordHistory(
          `الحرامي والملك: ${outcome.isOfficerCorrect ? 'الظابط كشف الحرامي' : 'الظابط أخطأ'}، والملك حكم على ${outcome.punishedPlayer.playerName} بـ ${strikeOrder.summaryLabel} على ظهر اليد.`
        );
      }
    } else {
      const challenges = selectChallengesForDecree(decreeIntensity, challengeCount);
      setMixedStrikeDecree(null);
      setHotDelivered(0);
      setColdDelivered(0);
      setSelectedChallenges(challenges);
      setCompletedChallengeIds([]);
      if (outcome) {
        onRecordHistory(
          `الحرامي والملك: ${outcome.isOfficerCorrect ? 'الظابط كشف الحرامي' : 'الظابط أخطأ'}، والملك حكم على ${outcome.punishedPlayer.playerName} بـ ${challenges.length} تحدي (${decreeIntensity}).`
        );
      }
    }
    setPhase('execution');
  };

  const handleDeliverHotStrike = () => {
    if (!mixedStrikeDecree || hotDelivered >= mixedStrikeDecree.hotCount) return;
    soundFx.playStrikeHot();
    setHotDelivered((prev) => prev + 1);
  };

  const handleDeliverColdStrike = () => {
    if (!mixedStrikeDecree || coldDelivered >= mixedStrikeDecree.coldCount) return;
    soundFx.playStrikeCold();
    setColdDelivered((prev) => prev + 1);
  };

  const toggleChallengeDone = (id: string) => {
    soundFx.playClick();
    setCompletedChallengeIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const currentReveal = assignments[revealIndex];

  return (
    <div className="min-h-screen bg-[#0A0D14] text-slate-100 flex flex-col">
      <GameTopBar
        title="الحرامي والملك"
        subtitle="4 لاعبين · سخنين وباردين + 64 تحدي"
        onBackHome={onBackHome}
        soundEnabled={soundEnabled}
        onToggleSound={onToggleSound}
      />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 sm:py-8 space-y-6">
        {phase === 'setup' && (
          <div className="space-y-6">
            <section className="bg-[#151B28] border border-white/10 rounded-3xl p-5 space-y-3">
              <h2 className="font-display text-xl font-extrabold text-amber-400">
                يلا نبدأ السهرة!
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                اللعبة لـ <strong className="text-white">4 لاعبين بالضبط</strong>: الحرامي، الظابط، الملك، والجلاد. الظابط بيحقق ويشاور على الحرامي، والملك يقدر يحكم بـ <strong className="text-amber-300">سخنين وباردين في نفس الوقت (بحد أقصى 10)</strong> أو بتحديات مضحكة من أصل 64 تحدي!
              </p>
            </section>

            <PlayerRosterEditor
              players={players}
              onChangePlayers={onChangePlayers}
              exactPlayers={4}
              title="اللاعبون الأربعة"
            />

            <button
              type="button"
              disabled={!isExactFour}
              onClick={startRound}
              className="w-full min-h-[54px] rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-extrabold text-base sm:text-lg flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
            >
              <Play className="w-5 h-5" aria-hidden="true" />
              <span>اخلط ووزع الأدوار الأربعة</span>
            </button>
          </div>
        )}

        {phase === 'reveal' && currentReveal && (
          <PassPhonePrivacyGate
            key={currentReveal.playerId}
            playerName={currentReveal.playerName}
            playerIndex={revealIndex}
            totalPlayers={4}
            onReveal={() => soundFx.playRoleReveal(currentReveal.role)}
            onCompletePlayer={handleRevealNext}
          >
            <div
              className={`text-center py-6 px-4 rounded-2xl border space-y-3 ${
                ROLE_META[currentReveal.role].colorClass
              }`}
            >
              <div className="w-14 h-14 rounded-2xl bg-black/25 flex items-center justify-center mx-auto">
                {currentReveal.role === 'الملك' && <Crown className="w-8 h-8" aria-hidden="true" />}
                {currentReveal.role === 'الظابط' && <Shield className="w-8 h-8" aria-hidden="true" />}
                {currentReveal.role === 'الحرامي' && <VenetianMask className="w-8 h-8" aria-hidden="true" />}
                {currentReveal.role === 'الجلاد' && <Gavel className="w-8 h-8" aria-hidden="true" />}
              </div>
              <h3 className="font-display text-3xl font-extrabold">
                {ROLE_META[currentReveal.role].title}
              </h3>
              <p className="text-sm text-slate-200 max-w-sm mx-auto leading-relaxed">
                {ROLE_META[currentReveal.role].hint}
              </p>
            </div>
          </PassPhonePrivacyGate>
        )}

        {phase === 'officer_accuse' && officer && (
          <section className="bg-[#151B28] border border-sky-400/25 rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="text-center space-y-2">
              <div className="w-14 h-14 rounded-2xl bg-sky-500/15 text-sky-400 flex items-center justify-center mx-auto">
                <Shield className="w-8 h-8" aria-hidden="true" />
              </div>
              <p className="text-xs font-bold text-sky-300">الظابط المُعلن للجميع:</p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                الظابط هو: <span className="text-sky-400">{officer.playerName}</span>
              </h2>
              <p className="text-sm text-slate-300 max-w-md mx-auto">
                اتناقشوا وراقبوا ردود الفعل. يا حضرة الظابط، شاور على الشخص اللي شاكك إنه <strong className="text-rose-400">الحرامي</strong>!
              </p>
            </div>

            <div className="space-y-2.5">
              {assignments
                .filter((a) => a.playerId !== officer.playerId)
                .map((candidate) => (
                  <button
                    key={candidate.playerId}
                    type="button"
                    onClick={() => handleOfficerPick(candidate.playerId)}
                    className="w-full min-h-[54px] px-5 rounded-2xl bg-[#0D111A] hover:bg-sky-500/15 border border-white/10 hover:border-sky-400 text-white font-bold text-base transition-colors"
                  >
                    اتهام: {candidate.playerName}
                  </button>
                ))}
            </div>
          </section>
        )}

        {phase === 'accusation_result' && outcome && (
          <section className="bg-[#151B28] border border-white/10 rounded-3xl p-6 sm:p-8 space-y-6 text-center">
            {outcome.isOfficerCorrect ? (
              <div className="space-y-2">
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-emerald-400">
                  تحقيق ناجح! الظابط صاد الحرامي!
                </h2>
                <p className="text-sm sm:text-base text-slate-200">
                  اختيار الظابط ({outcome.officer.playerName}) كان في محله، وفعلاً{' '}
                  <strong className="text-rose-400">{outcome.thief.playerName}</strong> هو الحرامي!
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-rose-400">
                  الظابط اتهم واحد بريء!
                </h2>
                <p className="text-sm sm:text-base text-slate-200">
                  {outcome.accused.playerName} طلع بريء! والحرامي الحقيقي كان{' '}
                  <strong className="text-amber-300">{outcome.thief.playerName}</strong>.
                  وبناءً عليه الظابط يتحمل حكم الملك!
                </p>
              </div>
            )}

            <div className="bg-[#0D111A] border border-white/10 rounded-2xl p-4 space-y-1">
              <div className="text-xs text-slate-400">المحكوم عليه في انتظار قرار الملك:</div>
              <div className="font-display text-2xl font-extrabold text-amber-400">
                {outcome.punishedPlayer.playerName}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                setPhase('king_decree');
              }}
              className="w-full min-h-[54px] rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-base sm:text-lg flex items-center justify-center gap-2"
            >
              <Crown className="w-5 h-5" aria-hidden="true" />
              <span>تحويل الجلسة للملك ({king?.playerName})</span>
            </button>
          </section>
        )}

        {phase === 'king_decree' && outcome && king && (
          <section className="bg-[#151B28] border border-amber-400/25 rounded-3xl p-5 sm:p-7 space-y-6">
            <div className="text-center space-y-1.5">
              <Crown className="w-10 h-10 text-amber-400 mx-auto" aria-hidden="true" />
              <h2 className="font-display text-2xl font-extrabold text-white">
                حكم الملك: <span className="text-amber-400">{king.playerName}</span>
              </h2>
              <p className="text-sm text-slate-300">
                يا جلالة الملك، قرر مصير <strong className="text-white">{outcome.punishedPlayer.playerName}</strong>: اخلط سخنين وباردين (إجمالي حتى 10)، تحديات مرحة، أو عفو ملكي!
              </p>
            </div>

            <div className="bg-[#0D111A] border border-white/10 rounded-2xl p-4 space-y-4">
              <div className="space-y-2">
                <span className="block text-xs font-bold text-slate-400">نوع الحكم:</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      setDecreeMode('hand_strikes');
                    }}
                    className={`min-h-[44px] px-2 rounded-xl font-bold text-xs sm:text-sm border transition-colors ${
                      decreeMode === 'hand_strikes'
                        ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                        : 'bg-[#151B28] border-white/10 text-slate-300'
                    }`}
                  >
                    على ظهر اليد (سخنين + باردين)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      setDecreeMode('challenges');
                    }}
                    className={`min-h-[44px] px-2 rounded-xl font-bold text-xs sm:text-sm border transition-colors ${
                      decreeMode === 'challenges'
                        ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                        : 'bg-[#151B28] border-white/10 text-slate-300'
                    }`}
                  >
                    تحديات مرحة (64 تحدي)
                  </button>
                </div>
              </div>

              {decreeMode === 'hand_strikes' ? (
                <div className="space-y-4">
                  {/* Quick Royal Presets */}
                  <div className="space-y-1.5">
                    <span className="block text-xs font-bold text-slate-400">تشكيلات ملكية سريعة:</span>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { label: '5 سخنين + 5 باردين', h: 5, c: 5 },
                        { label: '10 سخنين', h: 10, c: 0 },
                        { label: '10 باردين', h: 0, c: 10 },
                        { label: '4 سخنين + 6 باردين', h: 4, c: 6 },
                        { label: '3 سخنين + 2 باردين', h: 3, c: 2 },
                      ].map((preset) => {
                        const active = hotCount === preset.h && coldCount === preset.c;
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => applyPreset(preset.h, preset.c)}
                            className={`min-h-[36px] px-3 rounded-lg text-xs font-bold border transition-colors duration-100 whitespace-nowrap ${
                              active
                                ? 'bg-amber-500 text-slate-950 border-amber-400'
                                : 'bg-[#151B28] border-white/10 text-slate-300 hover:border-white/25'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Dual Mixer (Hot + Cold <= 10) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="bg-[#151B28] border border-rose-400/25 rounded-2xl p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-rose-400 font-bold text-sm">
                          <Flame className="w-4 h-4" aria-hidden="true" />
                          <span>سخنين (ضرب جامد)</span>
                        </div>
                        <span className="tabular-nums font-extrabold text-xl text-rose-300">
                          {hotCount}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-label="تقليل السخنين"
                          disabled={hotCount <= 0 || (hotCount === 1 && coldCount === 0)}
                          onClick={() => handleAdjustHot(-1)}
                          className="flex-1 min-h-[42px] rounded-xl bg-[#0D111A] hover:bg-white/10 disabled:opacity-35 border border-white/10 flex items-center justify-center text-white"
                        >
                          <Minus className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label="زيادة السخنين"
                          disabled={totalStrikesSelected >= 10}
                          onClick={() => handleAdjustHot(1)}
                          className="flex-1 min-h-[42px] rounded-xl bg-rose-500/20 hover:bg-rose-500/30 disabled:opacity-35 border border-rose-400/40 flex items-center justify-center text-rose-300"
                        >
                          <Plus className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="bg-[#151B28] border border-sky-400/25 rounded-2xl p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-sky-400 font-bold text-sm">
                          <Snowflake className="w-4 h-4" aria-hidden="true" />
                          <span>باردين (ضرب أخف)</span>
                        </div>
                        <span className="tabular-nums font-extrabold text-xl text-sky-300">
                          {coldCount}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-label="تقليل الباردين"
                          disabled={coldCount <= 0 || (coldCount === 1 && hotCount === 0)}
                          onClick={() => handleAdjustCold(-1)}
                          className="flex-1 min-h-[42px] rounded-xl bg-[#0D111A] hover:bg-white/10 disabled:opacity-35 border border-white/10 flex items-center justify-center text-white"
                        >
                          <Minus className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label="زيادة الباردين"
                          disabled={totalStrikesSelected >= 10}
                          onClick={() => handleAdjustCold(1)}
                          className="flex-1 min-h-[42px] rounded-xl bg-sky-500/20 hover:bg-sky-500/30 disabled:opacity-35 border border-sky-400/40 flex items-center justify-center text-sky-300"
                        >
                          <Plus className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Live Cap Bar */}
                  <div className="flex items-center justify-between gap-2 text-xs bg-[#151B28] border border-white/10 rounded-xl px-3.5 py-2.5">
                    <span className="text-slate-300">إجمالي الضربات في الحكم (الحد الأقصى 10):</span>
                    <span
                      className={`tabular-nums font-extrabold text-sm whitespace-nowrap shrink-0 ${
                        totalStrikesSelected === 10 ? 'text-amber-400' : 'text-emerald-400'
                      }`}
                    >
                      {totalStrikesSelected} / 10
                    </span>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <span className="block text-xs font-bold text-slate-400">مستوى التحديات:</span>
                    <div className="grid grid-cols-2 gap-2">
                      {(['خفيف', 'قوي'] as ChallengeIntensity[]).map((level) => (
                        <button
                          key={level}
                          type="button"
                          onClick={() => {
                            soundFx.playClick();
                            setDecreeIntensity(level);
                          }}
                          className={`min-h-[44px] rounded-xl font-bold text-sm border transition-colors ${
                            decreeIntensity === level
                              ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                              : 'bg-[#151B28] border-white/10 text-slate-300'
                          }`}
                        >
                          تحديات {level === 'خفيف' ? 'خفيفة ولطيفة' : 'قوية ومضحكة'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-400">عدد التحديات (من 1 إلى 10):</span>
                      <span className="tabular-nums font-extrabold text-amber-400 text-base">
                        {challengeCount}
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-2">
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => {
                            soundFx.playClick();
                            setChallengeCount(num);
                          }}
                          className={`min-h-[40px] rounded-lg font-bold tabular-nums text-sm border transition-colors ${
                            challengeCount === num
                              ? 'bg-amber-500 text-slate-950 border-amber-400'
                              : 'bg-[#151B28] text-slate-300 border-white/10 hover:border-white/25'
                          }`}
                        >
                          {num}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleIssueDecree}
                className="min-h-[52px] rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-base flex items-center justify-center gap-2"
              >
                <Gavel className="w-5 h-5" aria-hidden="true" />
                <span>
                  {decreeMode === 'hand_strikes'
                    ? `إصدار الحكم (${hotCount > 0 ? `${hotCount} سخنين` : ''}${hotCount > 0 && coldCount > 0 ? ' + ' : ''}${coldCount > 0 ? `${coldCount} باردين` : ''})`
                    : `إصدار الحكم (${challengeCount} تحدي)`}
                </span>
              </button>

              <button
                type="button"
                onClick={handleIssuePardon}
                className="min-h-[52px] rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-300 font-bold text-base flex items-center justify-center gap-2"
              >
                <Sparkles className="w-5 h-5" aria-hidden="true" />
                <span>العفو الكامل</span>
              </button>
            </div>
          </section>
        )}

        {phase === 'execution' && outcome && executioner && (
          <section className="bg-[#151B28] border border-purple-400/25 rounded-3xl p-5 sm:p-7 space-y-6">
            <div className="text-center space-y-2">
              <Gavel className="w-10 h-10 text-purple-300 mx-auto" aria-hidden="true" />
              <p className="text-xs font-bold text-purple-300">إعلان الجلاد ({executioner.playerName}):</p>
              {isPardoned ? (
                <>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-emerald-400">
                    عفو ملكي كامل!
                  </h2>
                  <p className="text-sm text-slate-200">
                    الملك عفا عن <strong className="text-white">{outcome.punishedPlayer.playerName}</strong>، لا توجد عقوبة هذه الجولة!
                  </p>
                </>
              ) : mixedStrikeDecree ? (
                <>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                    الحكم على <span className="text-amber-400">{outcome.punishedPlayer.playerName}</span>
                  </h2>
                  <p className="text-sm sm:text-base font-bold text-slate-100">
                    {mixedStrikeDecree.summaryLabel}
                  </p>
                  <p className="text-xs sm:text-sm text-slate-300">
                    السخنين ضرب جامد على ظهر اليد، والباردين ضرب أخف ولطيف.
                  </p>
                </>
              ) : (
                <>
                  <h2 className="font-display text-2xl font-extrabold text-white">
                    تنفيذ الحكم على: <span className="text-amber-400">{outcome.punishedPlayer.playerName}</span>
                  </h2>
                  <p className="text-xs text-slate-400">
                    اضغط على كل تحدي بعد ما يتنفذ علشان يتعلم عليه تم:
                  </p>
                </>
              )}
            </div>

            {!isPardoned && mixedStrikeDecree && (
              <div className="space-y-4">
                {mixedStrikeDecree.hotCount > 0 && (
                  <div className="bg-[#0D111A] border border-rose-400/25 rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-rose-400 flex items-center gap-1.5">
                        <Flame className="w-4 h-4" aria-hidden="true" />
                        <span>{mixedStrikeDecree.hotInstruction}</span>
                      </span>
                      <span className="tabular-nums font-extrabold text-rose-300 text-sm whitespace-nowrap shrink-0">
                        {hotDelivered} / {mixedStrikeDecree.hotCount}
                      </span>
                    </div>

                    <div className="grid grid-cols-5 gap-2">
                      {Array.from({ length: mixedStrikeDecree.hotCount }).map((_, idx) => (
                        <div
                          key={idx}
                          className={`h-9 rounded-xl border flex items-center justify-center font-bold tabular-nums text-xs transition-colors ${
                            idx < hotDelivered
                              ? 'bg-rose-500/25 border-rose-400 text-rose-300'
                              : 'bg-[#151B28] border-white/10 text-slate-500'
                          }`}
                        >
                          {idx + 1}
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={hotDelivered >= mixedStrikeDecree.hotCount}
                      onClick={handleDeliverHotStrike}
                      className="w-full min-h-[52px] rounded-2xl bg-rose-500 hover:bg-rose-400 disabled:opacity-45 text-white font-extrabold text-base transition-transform active:scale-[0.96]"
                    >
                      {hotDelivered >= mixedStrikeDecree.hotCount
                        ? `تم تنفيذ الـ ${mixedStrikeDecree.hotCount} سخنين!`
                        : `سجّل ضربة سخنة (${hotDelivered + 1} / ${mixedStrikeDecree.hotCount})`}
                    </button>
                  </div>
                )}

                {mixedStrikeDecree.coldCount > 0 && (
                  <div className="bg-[#0D111A] border border-sky-400/25 rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-sky-400 flex items-center gap-1.5">
                        <Snowflake className="w-4 h-4" aria-hidden="true" />
                        <span>{mixedStrikeDecree.coldInstruction}</span>
                      </span>
                      <span className="tabular-nums font-extrabold text-sky-300 text-sm whitespace-nowrap shrink-0">
                        {coldDelivered} / {mixedStrikeDecree.coldCount}
                      </span>
                    </div>

                    <div className="grid grid-cols-5 gap-2">
                      {Array.from({ length: mixedStrikeDecree.coldCount }).map((_, idx) => (
                        <div
                          key={idx}
                          className={`h-9 rounded-xl border flex items-center justify-center font-bold tabular-nums text-xs transition-colors ${
                            idx < coldDelivered
                              ? 'bg-sky-500/25 border-sky-400 text-sky-300'
                              : 'bg-[#151B28] border-white/10 text-slate-500'
                          }`}
                        >
                          {idx + 1}
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={coldDelivered >= mixedStrikeDecree.coldCount}
                      onClick={handleDeliverColdStrike}
                      className="w-full min-h-[52px] rounded-2xl bg-sky-500 hover:bg-sky-400 disabled:opacity-45 text-slate-950 font-extrabold text-base transition-transform active:scale-[0.96]"
                    >
                      {coldDelivered >= mixedStrikeDecree.coldCount
                        ? `تم تنفيذ الـ ${mixedStrikeDecree.coldCount} باردين!`
                        : `سجّل ضربة باردة (${coldDelivered + 1} / ${mixedStrikeDecree.coldCount})`}
                    </button>
                  </div>
                )}
              </div>
            )}

            {!isPardoned && !mixedStrikeDecree && (
              <ul className="space-y-2.5">
                {selectedChallenges.map((ch, idx) => {
                  const done = completedChallengeIds.includes(ch.id);
                  return (
                    <li key={ch.id}>
                      <button
                        type="button"
                        onClick={() => toggleChallengeDone(ch.id)}
                        className={`w-full text-right p-4 rounded-2xl border transition-colors flex items-start justify-between gap-3 ${
                          done
                            ? 'bg-emerald-500/15 border-emerald-400/40'
                            : 'bg-[#0D111A] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="text-xs text-amber-400 font-bold tabular-nums">
                            {idx + 1}. {ch.kind} · {ch.title}
                          </div>
                          <div className="text-sm text-slate-200 leading-relaxed">
                            {ch.description}
                          </div>
                        </div>
                        <span
                          className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 mt-1 ${
                            done
                              ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                              : 'border-white/20 text-transparent'
                          }`}
                        >
                          <Check className="w-4 h-4" aria-hidden="true" />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            <button
              type="button"
              onClick={() => {
                soundFx.playVictory();
                setPhase('summary');
              }}
              className="w-full min-h-[52px] rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-base"
            >
              إتمام التنفيذ وعرض ملخص الجولة
            </button>
          </section>
        )}

        {phase === 'summary' && (
          <section className="bg-[#151B28] border border-white/10 rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="text-center space-y-1">
              <h2 className="font-display text-2xl font-extrabold text-white">
                كشف كل الأدوار
              </h2>
              <p className="text-sm text-slate-400">
                الجولة خلصت.. يلا بينا على جولة جديدة!
              </p>
            </div>

            <ul className="space-y-2.5">
              {assignments.map((a) => (
                <li
                  key={a.playerId}
                  className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#0D111A] border border-white/10"
                >
                  <div>
                    <span className="font-bold text-white">{a.playerName}</span>
                    {(punishmentCounts[a.playerId] ?? 0) > 0 && (
                      <span className="text-xs text-slate-400 mr-2 tabular-nums">
                        (اتحكم عليه {punishmentCounts[a.playerId]} مرة)
                      </span>
                    )}
                  </div>
                  <span className="font-bold text-amber-400 whitespace-nowrap">{a.role}</span>
                </li>
              ))}
            </ul>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={startRound}
                className="min-h-[50px] rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-base flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>جولة جديدة</span>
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
