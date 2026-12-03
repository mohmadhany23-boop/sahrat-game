import {
  Eye,
  HeartPulse,
  Moon,
  Play,
  RotateCcw,
  Search,
  ShieldCheck,
  Skull,
  Sun,
  Trophy,
  Users,
  Vote,
} from 'lucide-react';
import { useState } from 'react';
import { GameTopBar } from '../components/GameTopBar';
import { NonIntrusiveSponsorBar } from '../components/NonIntrusiveSponsorBar';
import { PassPhonePrivacyGate } from '../components/PassPhonePrivacyGate';
import { PlayerRosterEditor } from '../components/PlayerRosterEditor';
import {
  assignMafiaRoles,
  checkMafiaWinner,
  getMafiaCounts,
  MafiaNightOutcome,
  MafiaPlayerState,
  MafiaWinner,
  resolveMafiaNight,
  tallyMafiaDayVotes,
} from '../engine/mafiaEngine';
import { Player } from '../engine/storage';
import { soundFx } from '../utils/sound';

type MafiaPhase = 'setup' | 'role_reveal' | 'night' | 'dawn' | 'day_vote' | 'game_over';

interface MafiaGameProps {
  players: Player[];
  onChangePlayers: (players: Player[]) => void;
  onRecordHistory: (summary: string) => void;
  onBackHome: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  supporterAdFree: boolean;
  onOpenSupport: () => void;
}

export function MafiaGame({
  players,
  onChangePlayers,
  onRecordHistory,
  onBackHome,
  soundEnabled,
  onToggleSound,
  supporterAdFree,
  onOpenSupport,
}: MafiaGameProps) {
  const [phase, setPhase] = useState<MafiaPhase>('setup');
  const [roster, setRoster] = useState<MafiaPlayerState[]>([]);
  const [nightNumber, setNightNumber] = useState<number>(1);
  const [turnIndex, setTurnIndex] = useState<number>(0);

  const [mafiaVotes, setMafiaVotes] = useState<Record<string, string>>({});
  const [doctorSaveId, setDoctorSaveId] = useState<string | null>(null);
  const [selectedNightChoiceId, setSelectedNightChoiceId] = useState<string>('');
  const [detectiveCheckedId, setDetectiveCheckedId] = useState<string>('');

  const [nightOutcome, setNightOutcome] = useState<MafiaNightOutcome | null>(null);
  const [dayVotes, setDayVotes] = useState<Record<string, string>>({});
  const [selectedDayVoteId, setSelectedDayVoteId] = useState<string>('');
  const [dayEliminatedMsg, setDayEliminatedMsg] = useState<string>('');
  const [winner, setWinner] = useState<MafiaWinner>(null);

  const isValidCount = players.length >= 4 && players.length <= 15;
  const countsPreview = getMafiaCounts(Math.max(4, Math.min(15, players.length)));
  const alivePlayers = roster.filter((p) => p.alive);

  const startSession = () => {
    if (!isValidCount) return;
    soundFx.playMafiaNight();
    const assigned = assignMafiaRoles(players);
    setRoster(assigned);
    setNightNumber(1);
    setTurnIndex(0);
    setMafiaVotes({});
    setDoctorSaveId(null);
    setSelectedNightChoiceId('');
    setDetectiveCheckedId('');
    setNightOutcome(null);
    setDayVotes({});
    setSelectedDayVoteId('');
    setDayEliminatedMsg('');
    setWinner(null);
    setPhase('role_reveal');
  };

  const handleRoleRevealNext = () => {
    if (turnIndex + 1 < roster.length) {
      setTurnIndex(turnIndex + 1);
    } else {
      soundFx.playMafiaNight();
      setTurnIndex(0);
      setMafiaVotes({});
      setDoctorSaveId(null);
      setSelectedNightChoiceId('');
      setDetectiveCheckedId('');
      setPhase('night');
    }
  };

  const currentNightPlayer = alivePlayers[turnIndex];

  const handleCompleteNightPlayer = () => {
    if (!currentNightPlayer) return;
    const updatedMafiaVotes =
      currentNightPlayer.role === 'مافيا' && selectedNightChoiceId
        ? { ...mafiaVotes, [currentNightPlayer.playerId]: selectedNightChoiceId }
        : mafiaVotes;
    const updatedDoctorSave =
      currentNightPlayer.role === 'دكتور' && selectedNightChoiceId
        ? selectedNightChoiceId
        : doctorSaveId;

    if (currentNightPlayer.role === 'مافيا' && selectedNightChoiceId) {
      setMafiaVotes(updatedMafiaVotes);
    }
    if (currentNightPlayer.role === 'دكتور' && selectedNightChoiceId) {
      setDoctorSaveId(updatedDoctorSave);
    }

    setSelectedNightChoiceId('');
    setDetectiveCheckedId('');

    if (turnIndex + 1 < alivePlayers.length) {
      setTurnIndex(turnIndex + 1);
      return;
    }

    // Resolve Mafia consensus target
    const targetTallies: Record<string, number> = {};
    for (const tid of Object.values(updatedMafiaVotes)) {
      targetTallies[tid] = (targetTallies[tid] ?? 0) + 1;
    }
    const chosenTargetId =
      Object.entries(targetTallies).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

    const outcome = resolveMafiaNight(roster, chosenTargetId, updatedDoctorSave);
    let nextRoster = roster;
    if (outcome.eliminatedPlayerId) {
      nextRoster = roster.map((p) =>
        p.playerId === outcome.eliminatedPlayerId ? { ...p, alive: false } : p
      );
      setRoster(nextRoster);
    }
    setNightOutcome(outcome);
    setDayEliminatedMsg('');

    const maybeWinner = checkMafiaWinner(nextRoster);
    if (maybeWinner) {
      setWinner(maybeWinner);
      if (maybeWinner === 'village') {
        soundFx.playVictory();
        onRecordHistory(`مافيا الليل: أهل القرية كسبوا بعد ليلة ${nightNumber}!`);
      } else {
        soundFx.playDefeat();
        onRecordHistory(`مافيا الليل: المافيا سيطرت على القرية في الليلة ${nightNumber}!`);
      }
      setPhase('game_over');
    } else {
      soundFx.playReveal();
      setPhase('dawn');
    }
  };

  const handleStartDayVote = () => {
    soundFx.playClick();
    setTurnIndex(0);
    setDayVotes({});
    setSelectedDayVoteId('');
    setPhase('day_vote');
  };

  const currentDayVoter = alivePlayers[turnIndex];

  const handleConfirmDayVote = () => {
    if (!currentDayVoter || !selectedDayVoteId) return;
    soundFx.playVoteCast();
    const nextVotes = { ...dayVotes, [currentDayVoter.playerId]: selectedDayVoteId };
    setDayVotes(nextVotes);
    setSelectedDayVoteId('');

    if (turnIndex + 1 < alivePlayers.length) {
      setTurnIndex(turnIndex + 1);
      return;
    }

    const result = tallyMafiaDayVotes(nextVotes, alivePlayers);
    let nextRoster = roster;
    if (result.eliminatedId) {
      const target = roster.find((p) => p.playerId === result.eliminatedId);
      nextRoster = roster.map((p) =>
        p.playerId === result.eliminatedId ? { ...p, alive: false } : p
      );
      setRoster(nextRoster);
      setDayEliminatedMsg(
        `أغلبية القرية استبعدوا ${target?.playerName ?? ''} (دوره كان: ${target?.role ?? ''})`
      );
    } else {
      setDayEliminatedMsg('حصل تعادل في الأصوات — محدش خرج النهارده!');
    }

    const maybeWinner = checkMafiaWinner(nextRoster);
    if (maybeWinner) {
      setWinner(maybeWinner);
      if (maybeWinner === 'village') {
        soundFx.playVictory();
        onRecordHistory('مافيا الليل: أهل القرية كشفوا كل المافيا وانتصروا!');
      } else {
        soundFx.playDefeat();
        onRecordHistory('مافيا الليل: المافيا نجحت في إقصاء القرية وانتصرت!');
      }
      setPhase('game_over');
    } else {
      soundFx.playMafiaNight();
      setNightNumber((n) => n + 1);
      setTurnIndex(0);
      setMafiaVotes({});
      setDoctorSaveId(null);
      setNightOutcome(null);
      setPhase('night');
    }
  };

  const currentRevealPlayer = roster[turnIndex];

  return (
    <div className="min-h-screen bg-[#0A0D14] text-slate-100 flex flex-col">
      <GameTopBar
        title="مافيا الليل"
        subtitle={
          phase === 'setup'
            ? '4–15 لاعب · بدون حاجة لمذيع خارجي'
            : `الليلة ${nightNumber} · الأحياء: ${alivePlayers.length}`
        }
        onBackHome={onBackHome}
        soundEnabled={soundEnabled}
        onToggleSound={onToggleSound}
      />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 sm:py-8 space-y-6">
        {phase === 'setup' && (
          <div className="space-y-6">
            <section className="bg-[#151B28] border border-white/10 rounded-3xl p-5 space-y-2">
              <h2 className="font-display text-xl font-extrabold text-indigo-400">
                المدينة نامت... والمفاجآت بتبدأ بالليل!
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                اللعبة بتدير الليل والنهار بالكامل بدل المذيع عشان الكل يلعب! بالليل الموبايل يلف على الأحياء بسرية: المافيا تختار ضحية، الدكتور ينقذ واحد، والمحقق يكشف هوية شخص واحد.
              </p>
            </section>

            <PlayerRosterEditor
              players={players}
              onChangePlayers={onChangePlayers}
              minPlayers={4}
              maxPlayers={15}
              title="سكان المدينة (4 إلى 15 لاعب)"
            />

            <section className="bg-[#151B28] border border-white/10 rounded-2xl p-4 space-y-2 text-xs sm:text-sm text-slate-300">
              <div className="font-bold text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-indigo-400" aria-hidden="true" />
                <span>توزيع الأدوار التلقائي لـ {players.length} لاعبين:</span>
              </div>
              <p className="text-slate-400 leading-relaxed">
                • <strong className="text-rose-400">{countsPreview.mafiaCount} مافيا</strong> ·{' '}
                <strong className="text-emerald-400">1 دكتور</strong>{' '}
                {countsPreview.hasDetective && (
                  <>
                    · <strong className="text-sky-400">1 محقق</strong>{' '}
                  </>
                )}
                · والباقي <strong className="text-slate-200">مواطنون شرفاء</strong>
              </p>
            </section>

            <button
              type="button"
              disabled={!isValidCount}
              onClick={startSession}
              className="w-full min-h-[54px] rounded-2xl bg-indigo-500 hover:bg-indigo-400 disabled:bg-slate-700 disabled:text-slate-400 text-white font-extrabold text-base sm:text-lg flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
            >
              <Play className="w-5 h-5" aria-hidden="true" />
              <span>توزيع الأدوار السري وبدء الليل</span>
            </button>
          </div>
        )}

        {phase === 'role_reveal' && currentRevealPlayer && (
          <PassPhonePrivacyGate
            key={`mafia_role_${currentRevealPlayer.playerId}`}
            playerName={currentRevealPlayer.playerName}
            playerIndex={turnIndex}
            totalPlayers={roster.length}
            accentColorClass="bg-indigo-500 hover:bg-indigo-400 text-white"
            onReveal={() => {
              if (currentRevealPlayer.role === 'مافيا') {
                soundFx.playSpySecret();
              } else {
                soundFx.playReveal();
              }
            }}
            onCompletePlayer={handleRoleRevealNext}
          >
            <div className="text-center p-5 rounded-2xl bg-[#0D111A] border border-white/10 space-y-3">
              <div
                className={`w-14 h-14 rounded-2xl mx-auto flex items-center justify-center ${
                  currentRevealPlayer.role === 'مافيا'
                    ? 'bg-rose-500/20 text-rose-400'
                    : currentRevealPlayer.role === 'دكتور'
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : currentRevealPlayer.role === 'محقق'
                    ? 'bg-sky-500/20 text-sky-400'
                    : 'bg-indigo-500/20 text-indigo-300'
                }`}
              >
                {currentRevealPlayer.role === 'مافيا' && <Skull className="w-8 h-8" />}
                {currentRevealPlayer.role === 'دكتور' && <HeartPulse className="w-8 h-8" />}
                {currentRevealPlayer.role === 'محقق' && <Search className="w-8 h-8" />}
                {currentRevealPlayer.role === 'مواطن' && <ShieldCheck className="w-8 h-8" />}
              </div>

              <div className="text-xs text-slate-400">دورك السري هو:</div>
              <h3 className="font-display text-3xl font-extrabold text-white">
                {currentRevealPlayer.role}
              </h3>

              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-sm mx-auto">
                {currentRevealPlayer.role === 'مافيا' &&
                  'مهمتك تخرج أهل القرية بالليل وتقنعهم بالنهار إنك بريء تمامًا!'}
                {currentRevealPlayer.role === 'دكتور' &&
                  'كل ليلة تقدر تحمي شخص واحد (أو تحمي نفسك) من هجوم المافيا!'}
                {currentRevealPlayer.role === 'محقق' &&
                  'كل ليلة تقدر تكشف هوية لاعب واحد وتعرف إذا كان مافيا ولا بريء.'}
                {currentRevealPlayer.role === 'مواطن' &&
                  'استنتج مين المافيا أثناء النقاش بالنهار وصوّت لإقصائهم!'}
              </p>

              {currentRevealPlayer.role === 'مافيا' &&
                roster.filter((p) => p.role === 'مافيا' && p.playerId !== currentRevealPlayer.playerId)
                  .length > 0 && (
                  <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-400/25 rounded-xl px-3 py-2 inline-block">
                    زملاؤك في المافيا:{' '}
                    <strong>
                      {roster
                        .filter(
                          (p) => p.role === 'مافيا' && p.playerId !== currentRevealPlayer.playerId
                        )
                        .map((p) => p.playerName)
                        .join('، ')}
                    </strong>
                  </p>
                )}
            </div>
          </PassPhonePrivacyGate>
        )}

        {phase === 'night' && currentNightPlayer && (
          <div className="space-y-4">
            {dayEliminatedMsg && turnIndex === 0 && (
              <div className="bg-amber-500/15 border border-amber-400/35 rounded-2xl p-4 text-center text-sm text-amber-200 font-semibold">
                نتيجة التصويت السابق: {dayEliminatedMsg}
              </div>
            )}

            <PassPhonePrivacyGate
              key={`mafia_night_${nightNumber}_${currentNightPlayer.playerId}`}
              playerName={currentNightPlayer.playerName}
              playerIndex={turnIndex}
              totalPlayers={alivePlayers.length}
              accentColorClass="bg-indigo-500 hover:bg-indigo-400 text-white"
              revealButtonLabel={`أنا ${currentNightPlayer.playerName} · افتح دوري الليلي`}
              hideButtonLabel="أنهيت دوري الليلي · مرر الموبايل"
              disableHideButton={
                (currentNightPlayer.role === 'مافيا' || currentNightPlayer.role === 'دكتور') &&
                !selectedNightChoiceId
              }
              onCompletePlayer={handleCompleteNightPlayer}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-center gap-2 text-indigo-300 text-xs font-bold">
                  <Moon className="w-4 h-4" aria-hidden="true" />
                  <span>الليلة رقم {nightNumber} · دورك: {currentNightPlayer.role}</span>
                </div>

                {currentNightPlayer.role === 'مافيا' && (
                  <div className="space-y-3">
                    <h3 className="text-center font-display text-lg font-extrabold text-rose-400">
                      اختار الضحية اللي هتستهدفوها الليلة:
                    </h3>
                    <div className="grid grid-cols-2 gap-2">
                      {alivePlayers
                        .filter((p) => p.role !== 'مافيا')
                        .map((target) => (
                          <button
                            key={target.playerId}
                            type="button"
                            onClick={() => {
                              soundFx.playClick();
                              setSelectedNightChoiceId(target.playerId);
                            }}
                            className={`min-h-[48px] px-3 rounded-xl border text-sm font-bold ${
                              selectedNightChoiceId === target.playerId
                                ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                                : 'bg-[#0D111A] border-white/10 text-white'
                            }`}
                          >
                            {target.playerName}
                          </button>
                        ))}
                    </div>
                  </div>
                )}

                {currentNightPlayer.role === 'دكتور' && (
                  <div className="space-y-3">
                    <h3 className="text-center font-display text-lg font-extrabold text-emerald-400">
                      اختار شخص تحميه من المافيا الليلة:
                    </h3>
                    <div className="grid grid-cols-2 gap-2">
                      {alivePlayers.map((target) => (
                        <button
                          key={target.playerId}
                          type="button"
                          onClick={() => {
                            soundFx.playClick();
                            setSelectedNightChoiceId(target.playerId);
                          }}
                          className={`min-h-[48px] px-3 rounded-xl border text-sm font-bold ${
                            selectedNightChoiceId === target.playerId
                              ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                              : 'bg-[#0D111A] border-white/10 text-white'
                          }`}
                        >
                          {target.playerName}{' '}
                          {target.playerId === currentNightPlayer.playerId ? '(نفسك)' : ''}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {currentNightPlayer.role === 'محقق' && (
                  <div className="space-y-3">
                    <h3 className="text-center font-display text-lg font-extrabold text-sky-400">
                      اختار لاعب تفحص هويته سرًا الليلة:
                    </h3>
                    <div className="grid grid-cols-2 gap-2">
                      {alivePlayers
                        .filter((p) => p.playerId !== currentNightPlayer.playerId)
                        .map((target) => (
                          <button
                            key={target.playerId}
                            type="button"
                            disabled={Boolean(detectiveCheckedId)}
                            onClick={() => {
                              soundFx.playMysteryClue();
                              setDetectiveCheckedId(target.playerId);
                            }}
                            className={`min-h-[48px] px-3 rounded-xl border text-sm font-bold ${
                              detectiveCheckedId === target.playerId
                                ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                                : 'bg-[#0D111A] border-white/10 text-white disabled:opacity-50'
                            }`}
                          >
                            {target.playerName}
                          </button>
                        ))}
                    </div>

                    {detectiveCheckedId && (
                      <div className="bg-[#0D111A] border border-sky-400/40 rounded-xl p-3 text-center text-sm font-extrabold">
                        {roster.find((p) => p.playerId === detectiveCheckedId)?.role === 'مافيا' ? (
                          <span className="text-rose-400">
                            تحرياتك أكدت إن {roster.find((p) => p.playerId === detectiveCheckedId)?.playerName} من المافيا!
                          </span>
                        ) : (
                          <span className="text-emerald-400">
                            تحرياتك بتقول إن {roster.find((p) => p.playerId === detectiveCheckedId)?.playerName} بريء مش مافيا.
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {currentNightPlayer.role === 'مواطن' && (
                  <div className="bg-[#0D111A] border border-white/10 rounded-2xl p-5 text-center space-y-2">
                    <Eye className="w-8 h-8 text-indigo-300 mx-auto" aria-hidden="true" />
                    <p className="text-sm text-slate-200">
                      أنت <strong className="text-white">مواطن شريف</strong> ونايم في أمان الله. خد نفس واضغط إخفاء الشاشة عشان محدش يشك إنك مواطن أو دكتور!
                    </p>
                  </div>
                )}
              </div>
            </PassPhonePrivacyGate>
          </div>
        )}

        {phase === 'dawn' && nightOutcome && (
          <section className="bg-[#151B28] border border-amber-400/30 rounded-3xl p-6 sm:p-8 text-center space-y-6">
            <div className="w-16 h-16 rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center mx-auto">
              <Sun className="w-9 h-9" aria-hidden="true" />
            </div>

            <div className="space-y-2">
              <p className="text-xs text-amber-300 font-bold">طلع الصبح على القرية...</p>
              {nightOutcome.wasSavedByDoctor ? (
                <>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-emerald-400">
                    معجزة! الدكتور أنقذ الضحية الليلة!
                  </h2>
                  <p className="text-sm text-slate-300">
                    المافيا حاولت تستهدف حد، بس الدكتور لحقه في اللحظة الأخيرة والكل صاحي سليم!
                  </p>
                </>
              ) : nightOutcome.eliminatedPlayerName ? (
                <>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-rose-400">
                    المافيا غدرت بـ {nightOutcome.eliminatedPlayerName}!
                  </h2>
                  <p className="text-sm text-slate-300">
                    اتناقشوا كويس دلوقتي وحاولوا تعرفوا مين المافيا من تصرفاته وكلامه!
                  </p>
                </>
              ) : (
                <h2 className="font-display text-2xl font-extrabold text-white">
                  عدّت ليلة هادية ومحدش اتأذى!
                </h2>
              )}
            </div>

            <div className="bg-[#0D111A] border border-white/10 rounded-2xl p-4 text-right space-y-2">
              <div className="text-xs font-bold text-slate-400">
                اللاعبون الأحياء حاليًا ({alivePlayers.length}):
              </div>
              <div className="flex flex-wrap gap-2">
                {alivePlayers.map((p) => (
                  <span
                    key={p.playerId}
                    className="px-3 py-1 rounded-lg bg-[#151B28] border border-white/10 text-xs font-bold text-white"
                  >
                    {p.playerName}
                  </span>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleStartDayVote}
              className="w-full min-h-[54px] rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-lg flex items-center justify-center gap-2"
            >
              <Vote className="w-5 h-5" aria-hidden="true" />
              <span>ابدأوا تصويت النهار السري</span>
            </button>
          </section>
        )}

        {phase === 'day_vote' && currentDayVoter && (
          <PassPhonePrivacyGate
            key={`mafia_day_${nightNumber}_${currentDayVoter.playerId}`}
            playerName={currentDayVoter.playerName}
            playerIndex={turnIndex}
            totalPlayers={alivePlayers.length}
            accentColorClass="bg-amber-500 hover:bg-amber-400 text-slate-950"
            revealButtonLabel={`أنا ${currentDayVoter.playerName} · صوّت لاستبعاد المافيا`}
            hideButtonLabel="تأكيد التصويت وإخفاء الشاشة"
            disableHideButton={!selectedDayVoteId}
            onCompletePlayer={handleConfirmDayVote}
          >
            <div className="space-y-4">
              <h3 className="text-center font-display text-xl font-extrabold text-white">
                مين أكتر واحد شاكك إنه من المافيا؟
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {alivePlayers
                  .filter((p) => p.playerId !== currentDayVoter.playerId)
                  .map((candidate) => (
                    <button
                      key={candidate.playerId}
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        setSelectedDayVoteId(candidate.playerId);
                      }}
                      className={`min-h-[50px] px-4 rounded-2xl border font-bold text-base ${
                        selectedDayVoteId === candidate.playerId
                          ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                          : 'bg-[#0D111A] border-white/10 text-white'
                      }`}
                    >
                      {candidate.playerName}
                    </button>
                  ))}
              </div>
            </div>
          </PassPhonePrivacyGate>
        )}

        {phase === 'game_over' && winner && (
          <div className="space-y-5">
            <section className="bg-[#151B28] border border-indigo-400/30 rounded-3xl p-6 sm:p-8 text-center space-y-4">
              <Trophy
                className={`w-14 h-14 mx-auto ${
                  winner === 'village' ? 'text-emerald-400' : 'text-rose-400'
                }`}
                aria-hidden="true"
              />
              <h2
                className={`font-display text-3xl font-extrabold ${
                  winner === 'village' ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {winner === 'village'
                  ? 'انتصار أهل القرية! اتكشفت كل المافيا!'
                  : 'المافيا سيطرت على القرية وانتصرت!'}
              </h2>
              {dayEliminatedMsg && <p className="text-xs text-slate-300">{dayEliminatedMsg}</p>}
            </section>

            <section className="bg-[#151B28] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-2.5">
              <h3 className="text-xs font-bold text-slate-400">كشف أدوار كل اللاعبين:</h3>
              <ul className="space-y-2">
                {roster.map((p) => (
                  <li
                    key={p.playerId}
                    className="bg-[#0D111A] border border-white/10 rounded-xl px-4 py-2.5 flex items-center justify-between text-sm"
                  >
                    <span className="font-bold text-white">
                      {p.playerName} {!p.alive ? '· (خرج)' : ''}
                    </span>
                    <span
                      className={`font-extrabold ${
                        p.role === 'مافيا'
                          ? 'text-rose-400'
                          : p.role === 'دكتور'
                          ? 'text-emerald-400'
                          : p.role === 'محقق'
                          ? 'text-sky-400'
                          : 'text-slate-300'
                      }`}
                    >
                      {p.role}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={startSession}
                className="min-h-[52px] rounded-2xl bg-indigo-500 hover:bg-indigo-400 text-white font-extrabold text-base flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>لعبة مافيا جديدة</span>
              </button>
              <button
                type="button"
                onClick={() => setPhase('setup')}
                className="min-h-[52px] rounded-2xl bg-white/5 hover:bg-white/10 border border-white/15 text-white font-bold text-base"
              >
                تعديل اللاعبين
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
